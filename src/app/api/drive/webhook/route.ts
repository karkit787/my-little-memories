import { after } from 'next/server';
import { notify, synchronize } from '@/data/driveSync';
export const maxDuration = 300;
export async function POST(request: Request) {
  try {
    const result=await notify(request.headers);
    if(!result)return new Response(null,{status:403});
    if(result===true)after(async () => { try { await synchronize(); } catch { /* durable signal remains pending */ } });
    return new Response(null,{status:204});
  } catch { return new Response(null,{status:503}); }
}
