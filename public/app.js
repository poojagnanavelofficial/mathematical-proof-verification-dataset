import {proofs,verify,pretty,atoms,truth,record} from "./proofs.js";

const $=id=>document.getElementById(id);
const splitNames={train:"Train",dev:"Development",test:"Test"};
let proof=proofs[0];
let checked=verify(proof);
let selected=checked.firstInvalidStep-1;
let world={};

function el(tag,text,style){
    const node=document.createElement(tag);
    if(text!==undefined)node.textContent=text;
    if(style)node.className=style;
    return node;
}
function button(text,style,onClick){
    const node=el("button",text,style);
    node.type="button";
    node.addEventListener("click",onClick);
    return node;
}

function filtered(){
    const split=$("split").value;
    return proofs.filter(item=>split==="all"||item.split===split);
}

function drawCatalog(){
    $("catalogList").replaceChildren(...filtered().map(item=>{
        const choice=button(undefined,"catalog-item",()=>{
            selectProof(item);
            $("catalogList").querySelector('[aria-current="true"]')?.focus({preventScroll:true});
        });
        choice.append(el("span",item.id,"proof-id"),el("span",item.name));
        if(item===proof)choice.setAttribute("aria-current","true");
        return choice;
    }));
}

function selectProof(item){
    proof=item;checked=verify(item);
    selected=$("blind").checked?item.lines.findIndex(line=>line.refs!==null):
        (checked.firstInvalidStep??item.lines.length)-1;
    $("proofMeta").textContent=`${proof.id} · ${splitNames[proof.split].toUpperCase()}`;
    $("proofTitle").textContent=proof.name;
    $("target").replaceChildren(el("span","Goal"),el("code",pretty(proof.goal)));
    drawCatalog();
    selectLine(selected);
}

function selectLine(index){
    selected=index;
    const refs=proof.lines[index].refs??[];
    const cited=refs.map(ref=>proof.lines[ref-1].expr);
    const names=atoms([...cited,proof.lines[index].expr]);
    world=Object.fromEntries(names.map(name=>[name,false]));
    drawLines();
    drawProbe(names);
}

function drawLines(){
    const refs=proof.lines[selected].refs??[];
    const blind=$("blind").checked;
    $("proofSummary").hidden=blind;
    $("proofSummary").textContent=checked.valid?"Proof verified. Every inference follows from its citations.":`First failing inference: line ${checked.firstInvalidStep}.`;
    $("proofSummary").classList.toggle("verified",checked.valid);
    const list=$("lines");
    list.replaceChildren(...proof.lines.map((line,i)=>{
        const item=checked.lines[i];
        const isPremise=line.refs===null;
        const style=isPremise?"premise":blind?"pending":item.status==="invalid"?"invalid":item.trusted?"valid":"blocked";
        const verdict={premise:"Premise",pending:"Inference",invalid:"Fails",valid:"Valid",blocked:"Dependency failed"}[style];
        const card=button(undefined,"line "+style,()=>{
            selectLine(i);
            list.querySelector("[aria-pressed=true]")?.focus({preventScroll:true});
        });
        card.setAttribute("aria-pressed",String(i===selected));
        card.setAttribute("aria-label",`Line ${i+1}, ${pretty(line.expr)}, ${verdict}`);
        if(refs.includes(i+1))card.classList.add("cited");
        card.append(el("span",String(i+1),"linenumber"),el("code",pretty(line.expr)),
            el("span",isPremise?"Given":"From "+line.refs.join(", "),"from"),
            el("span",verdict,"line-result"));
        return card;
    }));
}

function drawProbe(names){
    const line=proof.lines[selected];
    const result=checked.lines[selected];
    const blind=$("blind").checked;
    $("probeTitle").textContent="Line "+(selected+1);
    $("loadWitness").hidden=blind||!result.witness;
    document.querySelector(".probe fieldset").hidden=line.refs===null;
    $("explanation").textContent=line.refs===null?"This formula is given as a premise. Select an inference line to test what follows.":
        blind?"Try making all cited formulas true while the conclusion is false.":
        result.status==="invalid" ? `Line ${selected+1} fails under at least one assignment. ${proof.note}` :
        result.trusted ? `Checked all ${2**names.length} truth assignments. None makes every citation true and the conclusion false.` :
        "This inference follows from its citations, but a cited line depends on an earlier invalid inference.";
    $("toggles").replaceChildren(...names.map(name=>{
        const control=button("", "toggle",()=>{
            world[name]=!world[name];
            drawWorld();
        });
        control.dataset.atom=name;
        return control;
    }));
    drawWorld();
}

function drawWorld(){
    const line=proof.lines[selected];
    const content=$("conditions");
    const status=$("worldStatus");
    if(line.refs===null){content.replaceChildren();status.textContent="";return;}
    $("toggles").querySelectorAll("button").forEach(control=>{
        const name=control.dataset.atom;
        control.textContent=name+" = "+(world[name]?"True":"False");
        control.setAttribute("aria-pressed",String(world[name]));
    });
    const cited=line.refs.map(ref=>({label:"Citation "+ref,expr:proof.lines[ref-1].expr}));
    const evaluated=[...cited,{label:"Conclusion",expr:line.expr}].map(({label,expr})=>({label,expr,value:truth(expr,world)}));
    content.replaceChildren(...evaluated.map(({label,expr,value})=>{
        const card=el("div",undefined,"truth-card"+(value?" true":" false"));
        card.append(el("span",label),el("code",pretty(expr)),el("strong",value?"True":"False"));
        return card;
    }));
    const premisesTrue=evaluated.slice(0,-1).every(record=>record.value);
    const witness=premisesTrue&&!evaluated.at(-1).value;
    status.classList.toggle("witness",witness);
    status.textContent=witness?"Countermodel found: every cited premise is true and the conclusion is false.":
        premisesTrue?"The citations and conclusion are true in this assignment.":"At least one citation is false in this assignment.";
}

function download(includeKey){
    const lines=filtered().map(item=>JSON.stringify(record(item,includeKey))).join("\n")+"\n";
    const url=URL.createObjectURL(new Blob([lines],{type:"application/x-ndjson"}));
    const link=el("a");
    link.href=url;
    link.download=`proof-breakpoint-${$("split").value}-${includeKey?"labeled":"blind"}.jsonl`;
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
}

$("split").addEventListener("change",()=>{
    const options=filtered();
    selectProof(options.includes(proof)?proof:options[0]);
});
$("blind").addEventListener("change",()=>selectProof(proof));
$("loadWitness").addEventListener("click",()=>{
    world={...checked.lines[selected].witness};
    drawWorld();
});
$("keyExport").addEventListener("click",()=>download(true));
$("blindExport").addEventListener("click",()=>download(false));
selectProof(proof);
