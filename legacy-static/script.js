const SLABS = [{limit:100,rate:22},{limit:100,rate:32},{limit:100,rate:37},{limit:400,rate:48},{limit:Infinity,rate:55}];
function calcBill(units){
 let u=parseFloat(units)||0, bill=0, rem=u;
 for(let s of SLABS){ if(rem<=0)break; let take=Math.min(rem,s.limit); bill+=take*s.rate; rem-=take;}
 return Math.round(bill);
}
function calcSolar(units){
 let u=parseFloat(units)||0;
 let kw = (u/120); // Gujranwala: 1kW = 120 units
 let plates = Math.ceil(kw*1000/585);
 let cost = Math.round(kw*180000);
 let save = Math.round(calcBill(u)*0.85);
 let sqft = plates*20;
 let trees = Math.round(kw*12);
 localStorage.setItem('last_units',u);
 return {kw:kw.toFixed(1), plates, cost, save, sqft, trees};
}
function waQuote(units,bill){
 let text = `Assalam-o-Alaikum! My bill is ${units} units (Rs ${bill}), need solar quotation. From Bill Bachao - Gujranwala`;
 window.open(`https://wa.me/923001234567?text=${encodeURIComponent(text)}`,'_blank');
}
function waContact(){
 let n=document.getElementById('cname').value, u=document.getElementById('cunits').value, m=document.getElementById('cmsg').value;
 let text = `Name: ${n} | Units: ${u} | Message: ${m} - Bill Bachao`;
 window.open(`https://wa.me/923001234567?text=${encodeURIComponent(text)}`,'_blank');
}
// Load last reading
window.addEventListener('DOMContentLoaded',()=>{
 let last=localStorage.getItem('last_units');
 if(last && document.getElementById('units')) document.getElementById('units').value=last;
});