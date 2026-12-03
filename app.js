(() => {
"use strict";
const $ = id => document.getElementById(id);
const RED = new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
const BLACK = new Set([2,4,6,8,10,11,13,15,17,20,22,24,26,28,29,31,33,35]);
const BET_LABELS = {red:"Vermelho",black:"Preto",even:"Par",odd:"Ímpar",low:"1–18",high:"19–36"};
const fmt = n => Number(n).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const today = () => new Date().toISOString().slice(0,10);
const defaults = () => ({balance:1000,initialBalance:1000,net:0,wins:0,losses:0,rounds:0,history:[],chaseCount:0,streakCount:0,pauseCount:0,reloadCount:0,lastStake:0,lastOutcome:"",lossStreak:0,sessionStarted:Date.now(),sessionRounds:0,sessionWins:0,sessionLosses:0,cooldownUntil:0,protectUntil:0,protectReason:"",mode:"virtual",bet:"red",stake:2.5,activeBet:null,sessionCount:1,paused:false});
let state;
try { state = {...defaults(),...JSON.parse(localStorage.getItem("rcai_state")||"{}")}; } catch { state=defaults(); }
let sessionTicker=null, timerTicker=null;
function save(){localStorage.setItem("rcai_state",JSON.stringify(state));}
function color(n){return n===0?"green":RED.has(n)?"red":"black";}
function matches(bet,n){const c=color(n);return bet==="red"?c==="red":bet==="black"?c==="black":bet==="even"?n!==0&&n%2===0:bet==="odd"?n!==0&&n%2===1:bet==="low"?n>=1&&n<=18:n>=19&&n<=36;}
function money(n){return fmt(n);}
function update(){
 $("balance").textContent=money(state.balance); $("netResult").textContent=(state.net>=0?"+":"")+money(state.net); $("netResult").className=state.net>=0?"positive":"negative";
 $("roundCount").textContent=state.rounds; $("wins").textContent=money(state.wins); $("losses").textContent=money(state.losses); $("lossStreak").textContent=state.lossStreak;
 $("chaseCount").textContent=state.chaseCount; $("streakCount").textContent=state.streakCount; $("pauseCount").textContent=state.pauseCount; $("reloadCount").textContent=state.reloadCount;
 const elapsed=Math.max(0,Math.floor((Date.now()-state.sessionStarted)/1000)); $("sessionTime").textContent=String(Math.floor(elapsed/60)).padStart(2,"0")+":"+String(elapsed%60).padStart(2,"0");
 const completed=state.history.filter(x=>x.session===state.sessionCount);
 const good=completed.filter(x=>x.respected).length; const score=completed.length?Math.round(good/completed.length*100):null;
 $("score").textContent=score===null?"—":score+"/100"; $("scoreBar").style.width=(score||0)+"%";
 $("scoreText").textContent=score===null?"Registre algumas decisões para iniciar sua avaliação.":score>=80?"Você respeitou a maioria dos limites registrados. Continue priorizando a pausa.":score>=55?"Há sinais mistos. Observe especialmente o que acontece depois de uma perda.":"Há sinais de decisões impulsivas. Considere encerrar o treino e se afastar de apostas reais.";
 $("insightText").textContent=state.chaseCount?"O histórico registra "+state.chaseCount+" aumento(s) de aposta após perdas. Isso pode indicar tentativa de recuperar prejuízo. O mais seguro é interromper e fazer uma pausa.":state.lossStreak>=2?"Você está em uma sequência de perdas. O resultado anterior não torna uma vitória mais provável na próxima rodada.":"Neste momento, priorize decisões planejadas e respeite o limite de tempo. Resultado positivo ou negativo não mede seu autocontrole.";
 $("protectionText").textContent=state.paused?"Proteção ativa: a simulação está interrompida.": "Seus limites e sinais de impulso são acompanhados durante a simulação.";
 renderHistory(); save();
}
function renderHistory(){
 const list=$("historyList"); if(!state.history.length){list.innerHTML='<p class="muted">Nenhuma rodada registrada ainda.</p>';return;}
 list.innerHTML=state.history.slice().reverse().slice(0,80).map(x=>`<div class="history-item"><div><b>${x.betLabel} · ${money(x.stake)}</b><br><span>Resultado ${x.number} · ${x.colorLabel} · ${new Date(x.time).toLocaleString("pt-BR")}</span></div><b class="${x.delta>=0?"positive":"negative"}">${x.delta>=0?"+":""}${money(x.delta)}</b></div>`).join("");
}
function setTab(tab){document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));document.querySelectorAll(".tab-page").forEach(p=>p.classList.toggle("hidden",p.id!==tab));}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>setTab(b.dataset.tab)));
document.querySelectorAll(".mode").forEach(b=>b.addEventListener("click",()=>{state.mode=b.dataset.mode;document.querySelectorAll(".mode").forEach(x=>x.classList.toggle("active",x===b));$("manualEntry").classList.toggle("hidden",state.mode!=="manual");save();}));
document.querySelectorAll(".choice").forEach(b=>b.addEventListener("click",()=>{if(state.paused)return;state.bet=b.dataset.bet;document.querySelectorAll(".choice").forEach(x=>x.classList.toggle("selected",x===b));updateSummary();}));
document.querySelectorAll(".chip").forEach(b=>b.addEventListener("click",()=>{if(state.paused)return;state.stake=Number(b.dataset.value);document.querySelectorAll(".chip").forEach(x=>x.classList.toggle("selected",x===b));updateSummary();}));
function updateSummary(){$("betSummary").textContent=BET_LABELS[state.bet]+" · "+money(state.stake);}
function setResult(n){
 if(!Number.isInteger(n)||n<0||n>36){alert("Informe um número inteiro entre 0 e 36.");return;}
 if(!state.activeBet){alert("Registre uma aposta fictícia antes do resultado.");return;}
 const bet=state.activeBet, c=color(n), won=matches(bet.bet,n);
 // Roulette payout: even-money outside bets; zero loses.
 const delta=won?bet.stake:-bet.stake;
 state.balance+=delta; state.net+=delta; state.rounds++;state.sessionRounds++;
 if(delta>0){state.wins+=delta;state.sessionWins+=delta;state.lossStreak=0;state.lastOutcome="win";}
 else {state.losses+=bet.stake;state.sessionLosses+=bet.stake;state.lossStreak++;state.lastOutcome="loss";if(state.lossStreak===2)state.streakCount++;}
 const colorLabel=c==="red"?"Vermelho":c==="black"?"Preto":"Verde";
 state.history.push({number:n,colorLabel,bet:bet.bet,betLabel:BET_LABELS[bet.bet],stake:bet.stake,delta,time:Date.now(),session:state.sessionCount,respected:true});
 state.activeBet=null;
 $("lastNumber").textContent=n;$("lastNumber").className="result-ball "+c;$("lastColor").textContent=colorLabel+(won?" · Acertou":" · Não acertou");
 $("wheel").style.transform=`rotate(${360*(2+Math.random()*3)}deg)`;
 update();
 if(state.balance<=0){state.balance=0;startReloadCooldown();return;}
 if(state.lossStreak>=3){state.streakCount++;startProtection("Você teve três perdas consecutivas. O resultado anterior não prevê a próxima rodada. Faça uma pausa e encerre a tentativa de recuperar perdas.",120);}
}
function placeBet(){
 if(state.paused||state.cooldownUntil>Date.now()){return;}
 if(state.activeBet){alert("Resolva a rodada atual antes de registrar outra aposta.");return;}
 if(state.balance<=0){startReloadCooldown();return;}
 if(state.stake>state.balance){alert("Essa ficha é maior que o saldo fictício disponível.");return;}
 if(state.lastOutcome==="loss"&&state.lastStake&&state.stake>state.lastStake*1.5){
   state.chaseCount++;state.history.push({number:"—",colorLabel:"Proteção",bet:state.bet,betLabel:"Aumento após perda",stake:state.stake,delta:0,time:Date.now(),session:state.sessionCount,respected:false});
   state.lastStake=state.stake;update();startProtection("Você aumentou bastante o valor depois de uma perda. Isso pode ser uma tentativa de recuperar o prejuízo. A simulação será interrompida para reflexão.",180);return;
 }
 state.lastStake=state.stake;state.activeBet={bet:state.bet,stake:state.stake};
 if(state.mode==="virtual"){const n=Math.floor(Math.random()*37);setTimeout(()=>setResult(n),550);}
 else {$("manualEntry").classList.remove("hidden");$("manualNumber").focus();$("protectionText").textContent="Aposta fictícia registrada. Informe o número observado na roleta."; }
 update();
}
$("placeBet").addEventListener("click",placeBet);
$("recordManual").addEventListener("click",()=>{const n=Number($("manualNumber").value);if($("manualNumber").value.trim()==="")return;setResult(n);$("manualNumber").value="";});
$("manualNumber").addEventListener("keydown",e=>{if(e.key==="Enter")$("recordManual").click();});
function startProtection(message,seconds){
 if(state.paused)return;state.paused=true;state.pauseCount++;state.protectUntil=Date.now()+seconds*1000;state.protectReason=message;state.activeBet=null;
 $("modalMessage").textContent=message;$("modal").classList.remove("hidden");$("modalAction").disabled=true;$("modalAction").textContent="Continuar em pausa";$("reflection").value="";
 runTimer("protect");
 update();
}
function startReloadCooldown(){
 state.paused=true;state.reloadCount++;state.cooldownUntil=Date.now()+600000;state.activeBet=null;
 $("reloadModal").classList.remove("hidden");$("requestReload").disabled=true;runTimer("reload");update();
}
function runTimer(type){
 clearInterval(timerTicker);
 const tick=()=>{
  const until=type==="reload"?state.cooldownUntil:state.protectUntil;
  const left=Math.max(0,Math.ceil((until-Date.now())/1000));
  const target=type==="reload"?$("reloadTimer"):$("modalTimer");
  target.textContent=String(Math.floor(left/60)).padStart(2,"0")+":"+String(left%60).padStart(2,"0");
  if(left<=0){clearInterval(timerTicker);if(type==="reload")$("requestReload").disabled=false;else $("modalAction").disabled=!$("reflection").value.trim();}
 };
 tick();timerTicker=setInterval(tick,500);
}
$("reflection").addEventListener("input",()=>{if(Date.now()>=state.protectUntil)$("modalAction").disabled=!$("reflection").value.trim();});
$("modalAction").addEventListener("click",()=>{if(Date.now()<state.protectUntil||!$("reflection").value.trim())return;state.history.push({number:"—",colorLabel:"Reflexão",bet:"",betLabel:"Pausa concluída: "+$("reflection").value.trim().slice(0,120),stake:0,delta:0,time:Date.now(),session:state.sessionCount,respected:true});state.paused=false;state.protectUntil=0;$("modal").classList.add("hidden");update();});
$("closeApp").addEventListener("click",()=>{$("modal").classList.add("hidden");state.paused=true;save();});
$("requestReload").addEventListener("click",()=>{if(Date.now()<state.cooldownUntil)return;state.balance+=1000;state.initialBalance+=1000;state.paused=false;state.cooldownUntil=0;state.sessionCount++;state.sessionStarted=Date.now();state.sessionRounds=0;state.sessionWins=0;state.sessionLosses=0;state.lossStreak=0;$("reloadModal").classList.add("hidden");update();});
$("reloadClose").addEventListener("click",()=>{$("reloadModal").classList.add("hidden");state.paused=true;save();});
$("endSession").addEventListener("click",()=>{if(!confirm("Encerrar esta sessão de treinamento? O histórico será mantido."))return;state.activeBet=null;state.sessionCount++;state.sessionStarted=Date.now();state.sessionRounds=0;state.sessionWins=0;state.sessionLosses=0;state.lossStreak=0;update();});
$("exportData").addEventListener("click",()=>{const blob=new Blob([JSON.stringify(state,null,2)],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="roulette-control-historico.json";a.click();URL.revokeObjectURL(a.href);});
$("resetData").addEventListener("click",()=>{if(!confirm("Apagar todo o histórico e reiniciar a carteira neste dispositivo?"))return;localStorage.removeItem("rcai_state");location.reload();});
function init(){
 document.querySelectorAll(".mode").forEach(x=>x.classList.toggle("active",x.dataset.mode===state.mode));$("manualEntry").classList.toggle("hidden",state.mode!=="manual");
 document.querySelectorAll(".choice").forEach(x=>x.classList.toggle("selected",x.dataset.bet===state.bet));document.querySelectorAll(".chip").forEach(x=>x.classList.toggle("selected",Number(x.dataset.value)===state.stake));updateSummary();update();
 if(state.cooldownUntil>Date.now()){$("reloadModal").classList.remove("hidden");runTimer("reload");}
 else if(state.protectUntil>Date.now()){$("modalMessage").textContent=state.protectReason;$("modal").classList.remove("hidden");runTimer("protect");}
 sessionTicker=setInterval(()=>{$("sessionTime").textContent=String(Math.floor((Date.now()-state.sessionStarted)/60000)).padStart(2,"0")+":"+String(Math.floor((Date.now()-state.sessionStarted)/1000)%60).padStart(2,"0");},1000);
}
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./service-worker.js").catch(()=>{}));
init();
})();