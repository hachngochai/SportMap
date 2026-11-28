import {assessmentFacts,domainCopy,type SportAssessment} from "./sport-domain";
export function SportFacts({assessment,legacy,compact=false,omitFormat=false,omitLevel=false}:{assessment?:SportAssessment|null;legacy?:string;compact?:boolean;omitFormat?:boolean;omitLevel?:boolean}){
 if(!assessment)return <p className="mt-2 text-xs text-slate-600">{legacy?`${legacy} · `:""}{domainCopy.legacy}</p>;
 const facts=assessmentFacts(assessment,compact).slice(0,compact?3:undefined)
  .filter((_,index)=>!(omitFormat&&index===0)&&!(omitLevel&&index===1));
 return facts.length>0&&<ul className="mt-2 grid gap-1 text-sm">{facts.map(fact=><li key={fact}>{fact}</li>)}</ul>;
}
