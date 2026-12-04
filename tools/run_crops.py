import json,subprocess,sys,os
J={'2020-12':'11. N3 12-2020/11. N3 12-2020.pdf','2021-07':'12. N3 7-2021/12. N3 7-2021.pdf','2021-12':'12. N3 12-2021/12. N3 12-2021.pdf','2022-07':'13. N3 7-2022/13. N3 7 2022.pdf','2022-12':'13. N3 12-2022/13. N3 12-2022 .pdf','2023-07':'14. N3 7-2023/14. N3 tháng 7-2023.pdf','2023-12':'14. N3 12-2023/14. N3 12.2023 .pdf','2024-07':'15. N3 7-2024/15. N3 7.2024.pdf','2024-12':'15. N3 12-2024/15. N3 12-2024 (261015).pdf','2025-07':'16. N3 7-2025/16. N3 7-2025.pdf','2025-12':'17. N3 12-2025/17.N3 12-2025 (261102).pdf','2026-07':'18. N3 7-2026/18. N3 7-2026 (261021).pdf'}
sys.path.insert(0,os.path.dirname(__file__)); from crop_listen import run
W=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
res={}
for k,f in J.items():
    out,r7=run('/Users/lngok/N3 (JLPT)/'+f, W+'/img/'+k, k)
    res[k]={'listen':out,'r7':r7}; print(k, sorted(out), r7)
json.dump(res,open(W+'/src/_images.json','w'),indent=1)
