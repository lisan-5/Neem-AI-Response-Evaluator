// Work on words and punctuation separately, preserving the original spacing.
// For long answers bound memory by highlighting the middle as one change.
export function compareText(before,after){
  const tokens=text=>text.match(/[\p{L}\p{M}\p{N}]+|\s+|[^\s]/gu)||[]
  const a=tokens(before),b=tokens(after)
  const pairs=[[],[]]
  function push(side,value,changed){
    if(!value)return
    const list=pairs[side],last=list.at(-1)
    if(last?.changed===changed)last.text+=value
    else list.push({text:value,changed})
  }
  let i=0,j=0,m=a.length,n=b.length
  function same(){
    push(0,a[i++],false)
    push(1,b[j++],false)
  }
  while(i<m&&j<n&&a[i]===b[j])same()
  while(m>i&&n>j&&a[m-1]===b[n-1]){m--;n--}
  if((m-i)*(n-j)>250000){
    push(0,a.slice(i,m).join(''),true)
    push(1,b.slice(j,n).join(''),true)
    i=m;j=n
  }else{
    const width=n-j+1
    const table=new Uint16Array((m-i+1)*width)
    const at=(x,y)=>(m-x)*width+n-y
    for(let x=m-1;x>=i;x--)for(let y=n-1;y>=j;y--){
      table[at(x,y)]=a[x]===b[y]?table[at(x+1,y+1)]+1:Math.max(table[at(x+1,y)],table[at(x,y+1)])
    }
    while(i<m||j<n){
      if(i<m&&j<n&&a[i]===b[j])same()
      else if(j===n||(i<m&&table[at(i+1,j)]>=table[at(i,j+1)]))push(0,a[i++],true)
      else push(1,b[j++],true)
    }
  }
  while(i<a.length)same()
  return pairs
}
