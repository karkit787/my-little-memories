'use client';

import { useState } from 'react';
import { AlbumsApp, OpenAlbum } from './AlbumsApp';
import { PixelIcon, TigerMascot } from './PixelArt';
import { TigerTube } from './TigerTube';

const SITES = {
  'home.local': 'TigerNet Home',
  'tigertube.local': 'TigerTube',
  'memories.local': 'Photo Albums',
} as const;
type Tab = { id: number; history: string[]; index: number };
function normalize(value: string) {
  return value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/$/, '');
}

export function TigerNet({ onAlbum, visible = true }: { onAlbum: OpenAlbum; visible?: boolean }) {
  const [tabs, setTabs] = useState<Tab[]>([{ id: 1, history: ['home.local'], index: 0 }]);
  const [active, setActive] = useState(1);
  const [address, setAddress] = useState('home.local');
  const [loading, setLoading] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [showHistory, setShowHistory] = useState(false);
  const tab = tabs.find(t => t.id === active)!;
  const site = tab.history[tab.index];
  const navigate = (value: string) => {
    const target = normalize(value);
    if (!target) return;
    setTabs(prev => prev.map(t => t.id === active ? { ...t, history: [...t.history.slice(0,t.index+1), target], index:t.index+1 } : t));
    setAddress(target); flash();
  };
  const flash = () => { setLoading(true); setTimeout(()=>setLoading(false), 240); };
  const go = (offset: number) => {
    const index = tab.index + offset;
    if (index < 0 || index >= tab.history.length) return;
    setTabs(prev=>prev.map(t=>t.id===active?{...t,index}:t));setAddress(tab.history[index]);flash();
  };
  const selectTab = (t: Tab) => {setActive(t.id);setAddress(t.history[t.index]);};
  const addTab = () => {const t={id:Date.now(),history:['home.local'],index:0};setTabs(prev=>[...prev,t]);selectTab(t);};
  const closeTab = (id:number) => {
    if(tabs.length===1){navigate('home.local');return;}
    const next=tabs.filter(t=>t.id!==id);setTabs(next);if(active===id)selectTab(next[0]);
  };
  const shortcuts = () => Object.entries(SITES).filter(([key])=>key!=='home.local').map(([key,label])=><button key={key} onClick={()=>navigate(key)}><PixelIcon name={key==='tigertube.local'?'tube':key==='memories.local'?'albums':'browser'} size={28}/>{label}</button>);
  return <div className="tn-browser">
    <div className="tn-tabs">{tabs.map(t=><div key={t.id} className={active===t.id?'active':''}><button onClick={()=>selectTab(t)}>{SITES[t.history[t.index] as keyof typeof SITES] || t.history[t.index]}</button><button aria-label="Close tab" onClick={()=>closeTab(t.id)}>×</button></div>)}<button aria-label="New tab" onClick={addTab}>+</button></div>
    <form className="tn-toolbar" onSubmit={e=>{e.preventDefault();navigate(address);}}>
      <button type="button" aria-label="Back" disabled={tab.index===0} onClick={()=>go(-1)}>←</button><button type="button" aria-label="Forward" disabled={tab.index===tab.history.length-1} onClick={()=>go(1)}>→</button><button type="button" aria-label="Refresh" onClick={()=>{setRefresh(v=>v+1);flash();}}>↻</button><button type="button" onClick={()=>navigate('home.local')}>Home</button>
      <input aria-label="Address" value={address} onChange={e=>setAddress(e.target.value)}/><button>Go</button>
    </form>
    <div className="tn-bookmarks"><small>Bookmarks</small>{shortcuts()}<button onClick={()=>setShowHistory(v=>!v)}>History</button></div>
    {showHistory && <div className="tn-history">{[...new Set(tabs.flatMap(t=>t.history))].map(item=><button key={item} onClick={()=>navigate(item)}>{item}</button>)}</div>}
    <div className="tn-content">
      {tabs.map(t=><div key={t.id+'-'+refresh} style={{display:t.id===active?'block':'none',height:'100%'}}>
        {t.history[t.index]==='home.local' ? <div className="tn-home tos-page"><div className="tn-home-banner"><TigerMascot size={100}/><div><small>THE LITTLE MEMORIES WEB</small><h1>Welcome to TigerNet!</h1><p>A tiny corner of the internet, just for you.</p></div></div><form className="tn-home-search" onSubmit={e=>{e.preventDefault();navigate(String(new FormData(e.currentTarget).get('address')));}}><input name="address" aria-label="Search or enter address" placeholder="Where shall we go today?"/><button>Go exploring</button></form><h2>Favourite places</h2><div className="tn-shortcuts">{shortcuts()}</div><div className="tn-home-note">✦ Made for slow afternoons and little memories. ✦</div></div>
        : t.history[t.index]==='tigertube.local' ? <TigerTube visible={visible && t.id===active}/>
        : t.history[t.index]==='memories.local' ? <AlbumsApp onAlbum={onAlbum}/>
        : <div className="tos-empty"><TigerMascot pose="sleep" size={90}/><h2>Page not found</h2><p>This address isn&apos;t part of TigerNet yet.</p><button onClick={()=>navigate('home.local')}>Back to home</button></div>}
      </div>)}
    </div><footer className="tn-status">{loading?<><TigerMascot pose="walk" size={27}/> Loading…</>:'Ready'} <span>{site}</span></footer>
  </div>;
}
