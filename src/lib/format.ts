const usd = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:0,maximumFractionDigits:2})
export const money=(n:number)=>n>0 && n<.01?'<$0.01':usd.format(n)
export const count=(n:number)=>n.toLocaleString('en-US')
