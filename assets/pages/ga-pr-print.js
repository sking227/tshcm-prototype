(function(){
  'use strict';
  const S=window.HCMStore, P=window.HCMPage, {$,esc}=P, F=S.fmt;
  const money=(n,c)=>n==null || n===''?'':F.num(n,c==='USD'?2:0);
  const box=(v,k)=>(v===k?'☑ ':'□ ')+k;
  const school='<h2>胡志明市臺灣學校</h2>';
  function signatures(doc,labels,roles,signed=false,kind='') {
    const stamp=(role,i)=>{
      if (!doc) return '';
      const step=doc.steps.find(x=>x.role===role);
      if (kind==='purchase' && role==='董事長' && !step) return '不適用';
      if (step?.status==='否決') return '否決';
      const time=i===0 ? doc.history.find(x=>x.action==='送出')?.time : step?.time;
      if (time) return '已通過<br>'+esc(F.date(time));
      return signed && i>0 && role!=='會計主任' ? '依簽呈' : '';
    };
    return '<table class="sign"><tr>'+labels.map(l=>'<th>'+l+'</th>').join('')+'</tr><tr>'+
      roles.map((r,i)=>'<td>'+stamp(r,i)+'</td>').join('')+'</tr></table>';
  }
  function advance(d) {
    const f=d.fields, petty=f.kind==='零用金預支單';
    const row=(k,v)=>'<tr><th style="width:28%">'+k+'</th><td>'+esc(v ?? '')+'</td></tr>';
    const roles=['申請人','單位主管','出納組長','總務主任'];
    if (!petty) roles.push('會計主任','校長');
    const extra=d.steps.map(x=>x.role).filter(r=>!roles.includes(r));
    if (d.steps.length) {
      if (d.fields.prDocNo && S.getDoc(d.fields.prDocNo)?.fields.signed && !petty) roles.splice(roles.indexOf('校長'),1);
      roles.push(...extra.filter((r,i)=>extra.indexOf(r)===i));
    } else if (petty && d.currency==='VND' && Number(d.amount)>S.PETTY_THRESHOLD) roles.push('校長');
    return school+'<h3>'+(petty?'零用金':'銀行')+'預支單</h3><table class="advance">'+
      row('編號／日期',d.docNo+'　'+d.date)+row('申請單位／申請人',[d.dept,d.requester].join('　'))+
      row('預支理由',f.reason)+row(petty?'預支依據':'經費來源（計畫編號／名稱）',f.basis)+
      row('預支金額',box(d.currency,'VND')+' 越幣　'+(petty?'':box(d.currency,'USD')+' 美金　')+money(d.amount,d.currency))+
      (petty?row('借用人簽名／借用日期','　　　　　　　　年　　月　　日'):
        row('預支方式',box(f.payMethod,'現金')+'（領款人簽名）　'+box(f.payMethod,'匯款')+'（匯款戶名）　'+(f.recipient||'')))+
      row('核銷金額',money(f.clearAmount,d.currency))+row('核銷日期',f.clearDate)+'</table>'+signatures(d,roles,roles);
  }
  function purchase(d,source) {
    const f=d.fields,c=d.currency,fmt=n=>money(n,c);
    const st=source || S.listDocs({type:['PR_SETTLE','ADVANCE_CLEAR']}).reverse().find(x=>x.fields.prDocNo===d.docNo && !S.canEdit(x));
    const a={...(st?.fields || f.acceptance || {})};
    if (a.usd == null || a.usd === '') {
      if (st && st.amountUsd != null) a.usd = st.amountUsd;
      else if (a.vnd != null && a.rate > 0) a.usd = S.toUsd(a.vnd, a.rate);
    }
    if (st && !a.vnd) {
      a.vnd=st.amountVnd; a.usd=st.amountUsd; a.rate=st.fxRate;
      a.payment=a.bankAccount?'銀行存款':'';
    }
    const rows=f.rows || [{name:f.items || d.title,description:f.reason,estimate:d.amount}];
    const t=S.totals(rows,f.vat || 0,c);
    const date=x=>esc(x || '');
    const refund=a.refund==null?(a.acceptedAt?'—':''):fmt(a.refund)+' '+c+(a.refund>0?' 應繳回':a.refund<0?' 應補付':' 剛好');
    const html=school+`
      <table><colgroup><col style="width:34%"><col style="width:16%"><col style="width:11%"><col><col style="width:6%"></colgroup>
      <tr><td rowspan="8" class="rules">備註<br>
      1、請購單之預算書名稱及用途別請依據「董事會通過之預算書明細表」填寫。<br>
      2、請購時尚未確定取得收據或合法憑證之金額，請用原子筆填寫於預估金額（禁用鉛筆填寫）。<br>
      3、如請購人已有收據或合法憑證，僅為申請費用，可直接填寫實際付款金額，不需填寫預估金額欄位。<br>
      4、該表單如有塗改之部分，請修改人於修改處用印表示負責。</td><th colspan="4">支 出 單 據 黏 存 單</th></tr>
      <tr><td colspan="2">預支日期／金額<br>${date(a.advanceDate)}　${fmt(a.advanceAmount)}</td><td colspan="2">支出日期／金額<br>${date(a.expenseDate)}　${F.vnd(a.vnd)} VND</td></tr>
      <tr><td colspan="3">帳務日期　${date(a.bookDate)}</td><td class="vertical" rowspan="7">附件　${esc(a.count ?? (st?st.attachments.length:'　'))} 張</td></tr>
      <tr><td colspan="3">${['零用金','庫存現金','銀行存款'].map(k=>box(a.payment,k)).join('　　 ')}</td></tr>
      <tr><td colspan="3">銀行帳戶　${esc(a.bankAccount || '')} ${esc(S.accountName(a.bankAccount))}</td></tr>
      <tr><th rowspan="3">支出金額</th><td colspan="2">當地幣　${F.vnd(a.vnd)} VND</td></tr>
      <tr><td colspan="2">美金折合率　${esc(a.rate || '')}</td></tr>
      <tr><td colspan="2">美金　${F.usd(a.usd)} USD</td></tr>
      <tr><td>驗收日期　${date(a.acceptedAt) || '　年　月　日'}</td><td colspan="3">預支還款　${refund}</td></tr></table>
      <div style="text-align:center">驗　收　單</div>`+
      signatures(st,['經辦','驗收','出納','總務','會計','校長'],['經辦','驗收','出納組長','總務主任','會計主任','校長'])+
      `<div class="glue">憑證黏貼線</div><h3>請購單</h3>
      <div class="heading"><span>請購單位　${esc(d.dept)}　請購人　${esc(d.requester || '')}</span><span>${esc(d.docNo)}</span></div>
      <div class="heading"><span>預算書名稱及用途別　${esc(f.purpose || f.budgetAccount || '')}</span><span>申請日期　${date(d.date)}</span></div>
      <table class="items"><colgroup>${[19,20,6,6,12,15,15,7].map(w=>'<col style="width:'+w+'%">').join('')}</colgroup>
      <thead><tr><th>物品名稱</th><th>支出說明</th><th>數量</th><th>單位</th><th>單價</th><th>預估金額</th><th>實際付款金額</th><th>幣別</th></tr></thead>
      <tbody>${rows.map(r=>'<tr>'+[r.name,r.description,r.qty,r.unit,fmt(r.price),fmt(r.estimate),fmt(r.actual),c].map(x=>'<td>'+esc(x ?? '')+'</td>').join('')+'</tr>').join('')}</tbody>
      <tbody class="summary">${[['合計',t.subtotal],['稅 VAT ('+esc(f.vat || 0)+'%)',t.tax],['總金額',t.total]].map(([k,v])=>'<tr><th colspan="5">'+k+'</th><td colspan="2">'+fmt(v)+'</td><td>'+c+'</td></tr>').join('')}
      <tr><td colspan="8" class="blank">空　白</td></tr></tbody></table>`;
    const printed=signatures(d,['請購人','單位主管','總務處','會計','校長','董事長'],['請購人','單位主管','總務主任','會計主任','校長','董事長'],f.signed,'purchase');
    return html+printed;
  }
  function render(){
    const d=S.getDoc($('pick').value);
    $('print').disabled=!d;
    $('paper').innerHTML=!d?'請先新增請購或預支單。':d.type==='ADVANCE'?advance(d):
      d.type==='PR'?purchase(d):purchase(S.getDoc(d.fields.prDocNo),d);
  }
  const options=S.listDocs({type:['PR','ADVANCE','PR_SETTLE','ADVANCE_CLEAR']}).reverse()
    .filter(d=>['PR','ADVANCE'].includes(d.type) || S.getDoc(d.fields.prDocNo));
  $('pick').innerHTML=options.map(d=>P.opt(d.docNo,d.docNo+' '+d.title+' · '+S.statusLabel(d))).join('');
  if (options.some(d=>d.docNo===P.param('docNo'))) $('pick').value=P.param('docNo');
  $('pick').onchange=render;
  $('print').onclick=()=>window.print();
  render();
})();
