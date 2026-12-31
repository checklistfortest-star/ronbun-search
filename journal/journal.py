"""今週のJournal：毎週3本のおすすめを weeks.json に書く。この1つで動く（クラウドでもMacでも同じ。Python標準の部品だけ）。
  python3 journal/journal.py list          候補の一覧（決めた雑誌だけ。前に出した論文とアプリにある論文は除く）
  python3 journal/journal.py abst PMID...  抄録
  python3 journal/journal.py check 日付    journal/日付.txt を抄録と照合し、weeks.json に入れる
  python3 journal/journal.py guard         git の変更が journal/ の中だけか確かめる
日付.txt の書き方（1本ごと）
  @@ PMID
  say= くまのひとこと（40字くらい。興味を引く問いかけ。数値や結論の言い切りは書かない）
  ja= 日本語の題名　　type= RCT・総説など　　area= 領域（AREASの名前。・で区切る）
  gist= 何が分かったか（抄録にあることだけ）　　why= 読む価値　　weak= 気をつける点
  num_ok= 数値:理由|…（抄録にない数値を使うときだけ）
抄録は保存しない。seen.json は出した論文の番号。"""
import re,sys,json,html,time,datetime,pathlib,subprocess,unicodedata,urllib.request,urllib.parse
from concurrent.futures import ThreadPoolExecutor
D=pathlib.Path(__file__).resolve().parent; A=D.parent; WEEKS=D/"weeks.json"; SEEN=D/"seen.json"
N=3; KEEP=8; NEED=["say","ja","type","area","gist","why","weak"]
AREAS=["集中治療","肝胆膵","循環器","消化管","腎・電解質","腫瘍","感染症","救急","膠原病・アレルギー","血液","呼吸器","内分泌・代謝","神経","その他"]
API="https://www.ebi.ac.uk/europepmc/webservices/rest/search?"; S3="https://pmc-oa-opendata.s3.amazonaws.com/"
BIG4=["N Engl J Med","Lancet","JAMA","BMJ"]
JAMAS=["JAMA "+x for x in "Netw Open|Intern Med|Oncol|Cardiol|Neurol|Surg|Psychiatry|Pediatr|Dermatol|Ophthalmol|Otolaryngol Head Neck Surg|Health Forum".split("|")]
EXTRA=["Intensive Care Med","Ann Intensive Care","Gut","Eur Heart J","J Gastroenterol"]   # 2026-12-26にユーザーが承認
def tier(j):
    """1=4大誌 2=Critical Care 3=JAMA姉妹誌 4=追加で承認された雑誌（ここまで確認なし） 9=確認が要る"""
    return 1 if j in BIG4 else 2 if j=="Crit Care" else 3 if j.startswith("JAMA ") else 4 if j in EXTRA else 9
def web(u):
    for z in range(3):
        try:
            with urllib.request.urlopen(u,timeout=40) as r: return r.read()
        except Exception:
            if z==2: raise
            time.sleep(1+z)
key=lambda s:re.sub(r"[^0-9a-zぁ-ヿ一-鿿]","",unicodedata.normalize("NFKD",s).lower())
def paper(x):
    t=re.sub(r"<[^>]+>","",html.unescape(html.unescape(x.get("title","")))); t=re.sub(r"\s+"," ",t).strip().rstrip(".")
    j=x.get("journalInfo",{}).get("journal",{}).get("isoabbreviation") or x.get("source","")
    c,d,m=x.get("pmcid"),x.get("doi",""),x.get("pmid")
    link=f"https://pmc.ncbi.nlm.nih.gov/articles/{c}/" if c else f"https://doi.org/{d}" if d else f"https://pubmed.ncbi.nlm.nih.gov/{m}/"
    return dict(title=t,journal=j,tier=tier(j),year=x.get("pubYear",""),doi=d,pmid=m,pmcid=c,link=link,free=bool(c),cited=x.get("citedByCount",0),
        retracted=any("retracted" in y.lower() for y in x.get("pubTypeList",{}).get("pubType",[])))
def pdfkey(c):
    """配布データにある本体PDFの場所。補足資料は選ばない。版が複数あれば新しいもの"""
    if not c: return None
    k=re.findall(rf"<Key>({c}\.(\d+)/{c}\.\2\.pdf)</Key>",web(S3+f"?list-type=2&prefix={c}.").decode())
    return max(k,key=lambda y:int(y[1]))[0] if k else None
DOCS=[(d.get("doi","").lower(),key(d.get("title",""))) for d in json.loads((A/"papers.json").read_text())["papers"]]
registered=lambda p:any((p["doi"] and a==p["doi"].lower()) or b==key(p["title"]) for a,b in DOCS)
SKIP=["JAMA "+x for x in ("Pediatr","Psychiatry","Ophthalmol","Dermatol","Otolaryngol Head Neck Surg","Health Forum")]   # 内科・集中治療・救急から遠いので、週の候補では見ない
LATE=["Gut","J Gastroenterol"]   # 無料公開が数か月遅れるので、2倍の期間を見る
KIND='(PUB_TYPE:"randomized controlled trial" OR PUB_TYPE:"practice guideline" OR PUB_TYPE:guideline OR PUB_TYPE:"meta-analysis" OR PUB_TYPE:"systematic review" OR PUB_TYPE:review OR ABSTRACT:"randomly assigned" OR ABSTRACT:randomized OR ABSTRACT:randomised OR TITLE:guideline OR TITLE:guidelines)'
OUT=[("小児・産婦人科",r"\b(child(ren|hood)?|p(a)?ediatrics?|infants?|neonat\w*|newborns?|preterm|adolescen\w*|pregnan\w*|maternal|obstetric\w*|postpartum|labou?r induction|preeclampsia)\b"),
     ("計画だけ",r"protocol for|study protocol|trial protocol|statistical analysis plan|rationale and design"),
     ("訂正・返信",r"^(correction|erratum|reply|response|author'?s? (reply|response)|letter|comment)\b|^re:|retraction"),
     ("二次解析・費用",r"secondary analysis|post[- ]hoc|exploratory analysis|mediation analysis|cost-effectiveness|scoping review"),
     ("動物・基礎",r"\b(mice|mouse|murine|rats?|porcine|swine|in vitro)\b")]
BAD={"letter","comment","editorial","case reports","news","published erratum","clinical trial protocol","retracted publication","retraction of publication"}
def drop(p):
    """落とす理由。残すものは空"""
    if p["tier"]==9: return "一覧にない雑誌"
    if p["retracted"] or BAD&{t.lower() for t in p["types"]}: return "種類"
    if not p["abst"].strip(): return "抄録なし"
    return next((n for n,r in OUT if re.search(r,p["title"],re.I)),"")
seen=lambda:json.loads(SEEN.read_text()) if SEEN.exists() else []
weeks=lambda:json.loads(WEEKS.read_text()) if WEEKS.exists() else []
today=lambda:datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).date()   # 日本の日付
def pull(q,n):
    x=json.loads(web(API+urllib.parse.urlencode(dict(query=q+" sort_date:y",format="json",resultType="core",pageSize=n))))["resultList"]["result"]
    ab=lambda s:re.sub(r"\s+"," ",re.sub(r"<[^>]+>"," ",html.unescape(s or ""))).strip()
    return [paper(y)|{"abst":ab(y.get("abstractText")),"types":y.get("pubTypeList",{}).get("pubType",[]),"date":y.get("firstPublicationDate","")} for y in x]
def pool(days):
    a=today(); w=lambda d:f"FIRST_PDATE:[{a-datetime.timedelta(d)} TO {a}] AND SRC:MED AND {KIND}"
    J=[j for j in BIG4[1:]+["Crit Care"]+JAMAS+EXTRA if j not in SKIP]
    Q=[(f'JOURNAL:"N Engl J Med" AND {w(days)}',200)]+[(f'JOURNAL:"{j}" AND IN_PMC:y AND {w(days*2 if j in LATE else days)}',200) for j in J]
    with ThreadPoolExecutor(4) as x: R=[p for r in x.map(lambda q:pull(*q),Q) for p in r]
    s=seen(); out={}; n={}
    for p in R:
        why=drop(p) or ("前に出した" if p["pmid"] in s else "") or ("登録済み" if registered(p) else "")
        if why: n[why]=n.get(why,0)+1
        else: out[p["pmid"]]=p
    return list(out.values()),n
def show(days=120):
    P,n=pool(days); print(f"今日 {today()}　候補 {len(P)}本　除いた数 {n}")
    for p in sorted(P,key=lambda p:(p["journal"]!="N Engl J Med",p["tier"],p["journal"])): print(p["pmid"],p["journal"],p["date"],"/".join(t for t in p["types"] if "Support" not in t and t.lower() not in("journal article","research-article"))or"種類未登録","|",p["title"][:170])
def abst(I):
    for i in I:
        for p in pull(f"EXT_ID:{int(i)} AND SRC:MED",1): print(f'\n{p["pmid"]} {p["journal"]} {p["date"]} | DOI {p["doi"]}\n{p["title"]}\n除く理由：{drop(p) or "なし"}\n{p["abst"][:4000]}')
num=lambda s:{x.replace(",","") for x in re.findall(r"\d+(?:[,\u2009\u202f ]\d{3})*(?:\.\d+)?",s.replace("·","."))}|{x.replace(",","") for x in re.findall(r"\d+(?:,\d{3})*(?:\.\d+)?",s.replace("·","."))}
def read(f):
    L=[]
    for ln in f.read_text().splitlines():
        ln=ln.strip()
        if not ln or ln[0]=="#": continue
        if ln.startswith("@@ "): L.append({"pmid":ln[3:].strip()})
        elif m:=re.match(r"(\w+)= (.+)",ln): L[-1][m[1]]=m[2].strip()
        else: sys.exit(f"NG 読めない行「{ln[:40]}」")
    return L
def check(d):
    X=read(D/f"{d}.txt"); E=[]; out=[]
    if not re.fullmatch(r"\d{4}-\d\d-\d\d",d): E.append("日付の形が違う")
    if not 1<=len(X)<=N or len({x["pmid"] for x in X})!=len(X): E.append(f"{len(X)}本ある（重複なしで{N}本まで）")
    L=[w for w in weeks() if w["date"]!=d]; old=set(seen())-{x["pmid"] for w in weeks() if w["date"]==d for x in w["items"]}
    for x in X:
        i=x["pmid"]; P=pull(f"EXT_ID:{i} AND SRC:MED",1) if re.fullmatch(r"\d{6,9}",i) else []
        if not P: E.append(f"{i}：見つからない"); continue
        p=P[0]; ar=[a for a in AREAS if a in x.get("area","")]
        if w:=drop(p): E.append(f"{i}：出せない論文（{w}）")
        if i in old: E.append(f"{i}：前の週に出した")
        if registered(p): E.append(f"{i}：もうアプリにある")
        E+=[f"{i}：{k}がない" for k in NEED if not x.get(k)]
        if not ar: E.append(f"{i}：領域が一覧にない")
        ok=dict(a.split(":",1) for a in x.get("num_ok","").split("|") if a); have=num(p["title"]+" "+p["abst"])
        for k in ("say","ja","gist","why","weak"):
            if m:=sorted(num(x.get(k,""))-have-set(ok)): E.append(f"{i}：{k}に、抄録にない数値 {m}")
        out.append({"pmid":i,"title":p["title"].rstrip("."),"journal":p["journal"],"date":p["date"],"doi":p["doi"],"url":p["link"] if p["pmcid"] else "https://doi.org/"+p["doi"],"free":bool(p["pmcid"]),"auto":bool(p["journal"]!="N Engl J Med" and pdfkey(p["pmcid"])),"areas":ar,**{k:x.get(k,"") for k in NEED if k!="area"}})
    if E: sys.exit("\n".join("NG "+e for e in E))
    WEEKS.write_text(json.dumps(sorted(L+[{"date":d,"items":out}],key=lambda w:w["date"],reverse=True)[:KEEP],ensure_ascii=False,indent=1)+"\n")
    SEEN.write_text(json.dumps(sorted(old|{x["pmid"] for x in out}))+"\n"); print("ok",d,len(out),"本",[(x["journal"],"自動" if x["auto"] else "手動") for x in out])
def guard():
    git=lambda *a:subprocess.run(["git","-C",str(A),"-c","core.quotepath=false",*a],capture_output=True,text=True,check=True).stdout.splitlines()
    X=[l[3:] for l in git("status","--porcelain","-uall")]+git("diff","--name-only","origin/main...HEAD"); B=[x for x in X if not re.fullmatch(r"journal/(weeks\.json|seen\.json|\d{4}-\d\d-\d\d\.txt)",x)]
    if B or not X: sys.exit(f"NG 変更してよいのは journal/ の weeks.json・seen.json・日付.txt だけ {B}")
    L=weeks(); T=json.dumps(L)
    if not L or len(L)>KEEP or not all(1<=len(w["items"])<=N for w in L) or len(T)>200000: sys.exit("NG weeks.json の形が違う")
    if "@" in T or "<" in T: sys.exit("NG weeks.json に @ か < がある")
    print("ok",sorted(set(X)))
if __name__=="__main__":
    a=sys.argv[1:]
    if a==["list"]: show()
    elif len(a)>1 and a[0]=="abst": abst(a[1:])
    elif len(a)==2 and a[0]=="check": check(a[1])
    elif a==["guard"]: guard()
    else: sys.exit(__doc__)
