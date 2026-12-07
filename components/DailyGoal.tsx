export type DailyGoalData={
 visitors:number;
 yesterday_same_time?:number;
 as_of?:string;
};
const target=1000;
const number=new Intl.NumberFormat('en-US');
const cutoffLabel=new Intl.DateTimeFormat('en-US',{
 timeZone:'America/Denver',hour:'numeric',minute:'2-digit',timeZoneName:'short'
});

export default function DailyGoal({data}:{data:DailyGoalData}){
 const today=data.visitors;
 const yesterday=data.yesterday_same_time;
 const snapshot=data.as_of?new Date(data.as_of):null;
 const cutoff=snapshot&&Number.isFinite(snapshot.getTime())?cutoffLabel.format(snapshot):null;
 const comparable=typeof yesterday==='number'&&Number.isFinite(yesterday);
 const difference=comparable?today-yesterday:0;
 const summary=difference===0?'Even with yesterday':
   number.format(Math.abs(difference))+' '+(difference>0?'ahead of':'behind')+' yesterday';
 const progress=(n:number)=>Math.min(100,Math.max(0,n/target*100));
 return <section className="panels goal-panel" aria-labelledby="daily-goal-heading">
  <article>
   <h2 id="daily-goal-heading">EMSCodeSim daily goal</h2>
   <b>{number.format(today)} / {number.format(target)} estimated visitors</b>
   <div className="bar goal-track" role="progressbar" aria-label="Today’s progress toward 1,000 visitors" aria-valuemin={0} aria-valuemax={target} aria-valuenow={Math.min(target,today)} aria-valuetext={number.format(today)+' of 1,000 estimated visitors'}>
    <i style={{width:progress(today)+'%'}}/>
    {comparable&&<span className="goal-marker" aria-hidden="true" style={{left:progress(yesterday)+'%'}}/>}
   </div>
   <p className="muted goal-caption">{(today/target*100).toFixed(1)}% of daily target{cutoff?' · As of '+cutoff:' · Mountain time'}</p>
   {comparable&&<div className="goal-comparison">
    <span><i className="goal-key" aria-hidden="true"/>Yesterday at the same time: <b>{number.format(yesterday)}</b></span>
    <strong className={difference>0?'goal-ahead':difference<0?'goal-behind':'muted'}>{summary}</strong>
   </div>}
  </article>
 </section>;
}
