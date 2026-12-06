// Only public, published content. Keep a short-lived per-tab cache so fresh
// server responses replace it without delaying repeat navigation.
const PREFIX="serazul-public-v1:";
const MAX_AGE=60_000;
export function readPublicSession<T>(key:string):T|null {
  try {
    const raw=sessionStorage.getItem(PREFIX+key);
    if(!raw)return null;
    const entry=JSON.parse(raw);
    if(typeof entry.at!=="number"||Date.now()-entry.at>MAX_AGE||Date.now()<entry.at)return null;
    return entry.value as T;
  }catch{return null;}
}
export function writePublicSession<T>(key:string,value:T):void {
  try {
    const encoded=JSON.stringify({at:Date.now(),value});
    if(encoded.length<=500_000)sessionStorage.setItem(PREFIX+key,encoded);
  }catch{/* Storage restrictions must never block public content. */}
}
