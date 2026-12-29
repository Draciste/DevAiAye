export function doc(messages,fontSize=20){
 const parts=['<</Type /Catalog /Pages 2 0 R /PageLabels <</Nums [0 <</S /D /St 20>>]>>>>','<</Type /Pages /Count '+messages.length+
  ' /Kids ['+messages.map((x,i)=>(4+2*i)+' 0 R').join(' ')+']>>','<</Type /Font /Subtype /Type1 /BaseFont /Helvetica>>'];
 for(const text of messages){
  const body=Array.isArray(text)?text.map(({x,y,value})=>'BT /F1 '+fontSize+' Tf '+x+' '+y+' Td ('+value+') Tj ET').join(' '):
   text?'BT /F1 '+fontSize+' Tf 56 700 Td ('+text.split('|').join(') Tj 0 -32 Td (')+') Tj ET':'q Q';
  parts.push('<</Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources <</Font <</F1 3 0 R>>>> /Contents '+(parts.length+2)+' 0 R>>',
   '<</Length '+body.length+'>>\nstream\n'+body+'\nendstream');
 }
 let pdf='%PDF-1.4\n',table='xref\n0 '+(parts.length+1)+'\n0000000000 65535 f \n';
 for(const [i,p] of parts.entries()){
  table+=String(pdf.length).padStart(10,'0')+' 00000 n \n';
  pdf+=(i+1)+' 0 obj\n'+p+'\nendobj\n';
 }
 return Buffer.from(pdf+table+'trailer\n<</Size '+(parts.length+1)+' /Root 1 0 R>>\nstartxref\n'+pdf.length+'\n%%EOF\n');
}
