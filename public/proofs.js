const not=a=>["not",a];
const and=(a,b)=>["and",a,b];
const or=(a,b)=>["or",a,b];
const implies=(a,b)=>["implies",a,b];
const iff=(a,b)=>["iff",a,b];
const symbols={and:"∧",or:"∨",implies:"→",iff:"↔"};
export const pretty=expr=>typeof expr==="string"?expr:expr[0]==="not"?"¬"+pretty(expr[1]):`(${pretty(expr[1])} ${symbols[expr[0]]} ${pretty(expr[2])})`;
const variables=expr=>typeof expr==="string"?[expr]:expr.slice(1).flatMap(variables);
export function truth(expr,world){
    if(typeof expr==="string")return Boolean(world[expr]);
    const [op,left,right]=expr;
    const a=truth(left,world);
    if(op==="not")return !a;
    const b=truth(right,world);
    if(op==="and")return a&&b;
    if(op==="or")return a||b;
    if(op==="implies")return !a||b;
    if(op==="iff")return a===b;
    throw Error("Unknown expression operator");
}
export function atoms(expressions){return [...new Set(expressions.flatMap(variables))].sort();}
export function countermodel(premises,target){
    const names=atoms([...premises,target]);
    for(let mask=0;mask<2**names.length;mask++){
        const world=Object.fromEntries(names.map((name,i)=>[name,Boolean(mask&(1<<i))]));
        if(premises.every(expr=>truth(expr,world))&&!truth(target,world))return world;
    }
    return null;
}
export function verify(proof){
    let failure=null;
    const lines=[];
    proof.lines.forEach((line,i)=>{
        if(line.refs===null){lines.push({status:"premise",trusted:true});return;}
        if(line.refs.some(ref=>!Number.isInteger(ref)||ref<1||ref>i))throw Error("Only earlier proof lines may be cited");
        const premises=line.refs.map(ref=>proof.lines[ref-1].expr);
        const witness=countermodel(premises,line.expr);
        if(witness&&!failure)failure=i+1;
        lines.push({status:witness?"invalid":"valid",witness,trusted:!witness&&line.refs.every(ref=>lines[ref-1].trusted)});
    });
    return {valid:failure===null,firstInvalidStep:failure,lines};
}

const P="P",Q="Q",R="R",S="S";
const cases=[
    {id:"MP",split:"train",name:"Modus ponens",premises:[implies(P,Q),P,R],step:Q,good:[1,2],bad:[1,3],extra:3,note:"The implication needs its antecedent."},
    {id:"MT",split:"train",name:"Modus tollens",premises:[implies(P,Q),not(Q),R],step:not(P),good:[1,2],bad:[1,3],extra:3,note:"The negated consequent is needed to rule out the antecedent."},
    {id:"AN",split:"train",name:"Conjunction",premises:[P,Q,R],step:and(P,Q),good:[1,2],bad:[1,3],extra:3,note:"Both conjuncts must be forced by the cited lines."},
    {id:"OE",split:"train",name:"Disjunctive syllogism",premises:[or(P,Q),not(P),R],badPremise:[2,not(Q)],step:Q,good:[1,2],extra:3,note:"The excluded alternative determines what remains."},
    {id:"AE",split:"train",name:"Conjunction elimination",premises:[and(P,Q),R],badPremise:[1,or(P,Q)],step:P,good:[1],extra:2,note:"An OR leaves either operand free to be false."},
    {id:"DN",split:"train",name:"Double negation",premises:[not(not(P)),Q],badPremise:[1,not(P)],step:P,good:[1],extra:2,note:"Two negations cancel. One reverses the value."},
    {id:"HS",split:"dev",name:"Implication chaining",premises:[implies(P,Q),implies(Q,R),S],badPremise:[2,implies(R,Q)],step:implies(P,R),good:[1,2],extra:3,note:"The direction of each implication matters."},
    {id:"OI",split:"dev",name:"Disjunction introduction",premises:[P,R],step:or(P,Q),good:[1],bad:[2],extra:2,note:"At least one disjunct must follow from the cited lines."},
    {id:"BI",split:"dev",name:"Biconditional transfer",premises:[iff(P,Q),Q,R],badPremise:[1,implies(P,Q)],step:P,good:[1,2],extra:3,note:"The edited relation gives only one direction."},
    {id:"RE",split:"test",name:"Resolution",premises:[or(P,Q),or(not(P),R),S],badPremise:[2,or(P,R)],step:or(Q,R),good:[1,2],extra:3,note:"The shared literal must occur with opposite polarity."},
    {id:"CA",split:"test",name:"Proof by cases",premises:[or(P,Q),implies(P,R),implies(Q,R),S],step:R,good:[1,2,3],bad:[1,2,4],extra:4,note:"Both possible branches must imply the same result."},
    {id:"DM",split:"test",name:"De Morgan’s law",premises:[not(or(P,Q)),R],badPremise:[1,not(and(P,Q))],step:and(not(P),not(Q)),good:[1],extra:2,note:"Negating OR and negating AND impose different constraints."}
];

const variants=cases.flatMap(group=>["A","B"].map(variant=>{
    const premises=group.premises.map((expr,i)=>variant==="B"&&group.badPremise?.[0]===i+1?group.badPremise[1]:expr);
    const refs=variant==="B"&&group.bad?group.bad:group.good;
    const goal=and(group.step,premises[group.extra-1]);
    return {family:group.id,name:group.name,split:group.split,note:group.note,goal,
        lines:[...premises.map(expr=>({expr,refs:null})),{expr:group.step,refs},{expr:goal,refs:[premises.length+1,group.extra]}]};
}));

const order=[1,2,5,0,7,8,4,10,3,6,11,9,12,15,16,13,17,14,18,21,23,20,19,22];
export const proofs=order.map((source,index)=>({...variants[source],id:"PB-"+String(index+1).padStart(2,"0")}));

export function record(proof,includeKey){
    const result=verify(proof);
    const base={id:proof.id,family:proof.family,split:proof.split,goal:pretty(proof.goal),goal_ast:proof.goal,
        steps:proof.lines.map((line,i)=>({line:i+1,formula:pretty(line.expr),formula_ast:line.expr,from:line.refs}))};
    if(!includeKey)return base;
    return {...base,valid:result.valid,first_invalid_step:result.firstInvalidStep,
        counterexample:result.firstInvalidStep?result.lines[result.firstInvalidStep-1].witness:null};
}
