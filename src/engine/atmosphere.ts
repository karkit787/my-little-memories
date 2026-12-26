import { TIME_THEMES, TimeTheme } from './palette';

export const WEATHERS = ['Clear','Partly cloudy','Overcast','Light rain','Heavy rain','Thunderstorm','Fog','Windy'] as const;
export type Weather = typeof WEATHERS[number];
export const PRESETS = {
  Natural: { weather: 'Partly cloudy', light: 1, animation: 1 },
  'Cozy Rain': { weather: 'Light rain', light: .7, animation: .7 },
  'Sunny Day': { weather: 'Clear', light: 1.2, animation: .65 },
  Melancholy: { weather: 'Overcast', light: .65, animation: .6 },
  Dreamy: { weather: 'Partly cloudy', light: 1.05, animation: .45 },
  'Windy Evening': { weather: 'Windy', light: .85, animation: 1.4 },
  'Starry Night': { weather: 'Clear', light: .65, animation: .45 },
} satisfies Record<string, {weather: Weather; light:number; animation:number}>;
export type Preset = keyof typeof PRESETS;
export type AtmosphereSettings = { weather: Weather; preset: Preset; intensity: number; light: number; animation: number; transition: number; lightning: boolean; reducedMotion: boolean };
export const DEFAULT_ATMOSPHERE: AtmosphereSettings = { ...PRESETS.Natural, preset:'Natural', intensity:.8, transition:8, lightning:false, reducedMotion:false };
type WeatherMix = { cloud:number; rain:number; fog:number; wind:number; storm:number };
const WEATHER_MIX: Record<Weather, WeatherMix> = {
  Clear:{cloud:.15,rain:0,fog:0,wind:.15,storm:0},
  'Partly cloudy':{cloud:.45,rain:0,fog:0,wind:.3,storm:0},
  Overcast:{cloud:.95,rain:0,fog:.25,wind:.3,storm:0},
  'Light rain':{cloud:.87,rain:.4,fog:.25,wind:.4,storm:0},
  'Heavy rain':{cloud:1,rain:1,fog:.4,wind:.65,storm:0},
  Thunderstorm:{cloud:1,rain:1,fog:.42,wind:1,storm:1},
  Fog:{cloud:.5,rain:0,fog:1,wind:.1,storm:0},
  Windy:{cloud:.55,rain:0,fog:0,wind:1.5,storm:0},
};
export const blend = (a:number,b:number,t:number) => a+(b-a)*t;
export function colorMix(a:string,b:string,t:number) {
  const rgb = (v:string) => [1,3,5].map(i=>parseInt(v.slice(i,i+2),16));
  const from=rgb(a),to=rgb(b);
  return '#'+from.map((v,i)=>Math.round(blend(v,to[i],Math.max(0,Math.min(1,t)))).toString(16).padStart(2,'0')).join('');
}
const dawn: TimeTheme = {...TIME_THEMES.sunset,skyTop:'#596d9b',skyBottom:'#f3b791',roomTint:'#bd8c87',roomTintAlpha:.13,sunbeamAlpha:.08};
const sunrise: TimeTheme = {...TIME_THEMES.morning,skyTop:'#a9c1dc',skyBottom:'#ffd29a',roomTint:'#eeb578',roomTintAlpha:.13,sunbeamAlpha:.18};
const golden: TimeTheme = {...TIME_THEMES.afternoon,skyTop:'#9db4cd',skyBottom:'#f5ce96',roomTint:'#e1a05f',roomTintAlpha:.13,sunbeamAlpha:.2,lampGlow:.4};
const twilight: TimeTheme = {...TIME_THEMES.night,skyTop:'#43476f',skyBottom:'#ad7189',treeSilhouette:'#34364f',roomTintAlpha:.27,sunbeamAlpha:.03,lampGlow:.9};
const KEYFRAMES: [number, TimeTheme][] = [[0,TIME_THEMES.night],[4.8,TIME_THEMES.night],[5.5,dawn],[6.3,sunrise],[8,TIME_THEMES.morning],[12,TIME_THEMES.afternoon],[15,TIME_THEMES.afternoon],[17,golden],[18.5,TIME_THEMES.sunset],[19.5,twilight],[21,TIME_THEMES.night],[24,TIME_THEMES.night]];
const smooth = (t:number) => t*t*(3-2*t);
function timeTheme(hour:number): TimeTheme {
  const index = Math.max(1,KEYFRAMES.findIndex(([h])=>h>=hour));
  const [start,a]=KEYFRAMES[index-1], [end,b]=KEYFRAMES[index];
  const t=smooth((hour-start)/(end-start));
  return {...a,skyTop:colorMix(a.skyTop,b.skyTop,t),skyBottom:colorMix(a.skyBottom,b.skyBottom,t),treeSilhouette:colorMix(a.treeSilhouette,b.treeSilhouette,t),roomTint:colorMix(a.roomTint,b.roomTint,t),sunbeamColor:colorMix(a.sunbeamColor,b.sunbeamColor,t),sunOrMoonColor:colorMix(a.sunOrMoonColor,b.sunOrMoonColor,t),roomTintAlpha:blend(a.roomTintAlpha,b.roomTintAlpha,t),sunbeamAlpha:blend(a.sunbeamAlpha,b.sunbeamAlpha,t),lampGlow:blend(a.lampGlow,b.lampGlow,t),monitorGlow:blend(a.monitorGlow,b.monitorGlow,t),pcRgbGlow:blend(a.pcRgbGlow,b.pcRgbGlow,t)};
}
export type AtmosphereFrame = WeatherMix & {hour:number; theme:TimeTheme; stars:number; motion:number; flash:number; dreamy:number};
export class AtmosphereController {
  private current: WeatherMix = WEATHER_MIX['Partly cloudy'];
  private from = this.current;
  private target = this.current;
  private key = '';
  private progress = 1;
  private light = 1;
  private fromLight = 1;
  private dreamy = 0;
  private fromDreamy = 0;
  update(hour:number, settings:AtmosphereSettings, dt:number, elapsed:number): AtmosphereFrame {
    const key=JSON.stringify(settings);
    if(key!==this.key){
      const first=this.key==='';
      this.key=key;this.from={...this.current};this.fromLight=this.light;this.fromDreamy=this.dreamy;
      const mix=WEATHER_MIX[settings.weather];
      this.target={cloud:blend(.1,mix.cloud,settings.intensity),rain:mix.rain*settings.intensity,fog:mix.fog*settings.intensity,wind:mix.wind*settings.intensity,storm:mix.storm*settings.intensity};
      if(settings.preset==='Melancholy')this.target.rain=Math.max(.15,this.target.rain);
      this.progress=first?1:0;
    }
    this.progress=Math.min(1,this.progress+dt/(Math.max(1,settings.transition)*1000));
    const t=smooth(this.progress);
    this.current={cloud:blend(this.from.cloud,this.target.cloud,t),rain:blend(this.from.rain,this.target.rain,t),fog:blend(this.from.fog,this.target.fog,t),wind:blend(this.from.wind,this.target.wind,t),storm:blend(this.from.storm,this.target.storm,t)};
    this.light=blend(this.fromLight,settings.light,t);
    this.dreamy=blend(this.fromDreamy,settings.preset==='Dreamy'?1:0,t);
    const {cloud,rain,fog,storm}=this.current;
    const theme=timeTheme(hour);
    const shade=cloud*.34+rain*.12+fog*.1;
    const motion=settings.reducedMotion?0:settings.animation;
    const flash=settings.lightning&&motion>0&&storm>.5&&elapsed%13000<120?storm*.5:0;
    theme.skyTop=colorMix(colorMix(theme.skyTop,'#49586b',shade),'#263143',storm*.32);
    theme.skyBottom=colorMix(colorMix(theme.skyBottom,'#83919a',shade),'#58647b',storm*.36);
    theme.skyBottom=colorMix(theme.skyBottom,'#e2b8d4',this.dreamy*.3);
    theme.sunbeamAlpha*=Math.max(0,1-shade*2)*this.light;
    theme.roomTintAlpha=Math.min(.62,Math.max(0,theme.roomTintAlpha+shade*.19+(1-this.light)*.17));
    theme.roomTint=colorMix(theme.roomTint,'#687483',shade*.75);
    theme.lampGlow=Math.min(1.2,theme.lampGlow+shade*.7+(1-this.light)*.5);
    const stars=Math.max(0,Math.min(1,(hour<12?6-hour:hour-19)/1.6))*(1-cloud*.85)*(1-fog);
    return {...this.current,hour,theme,stars,motion,flash,dreamy:this.dreamy};
  }
}
