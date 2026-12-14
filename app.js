const visualInput=document.querySelector('#visualInput');
const audioInput=document.querySelector('#audioInput');
const sourceVideo=document.querySelector('#sourceVideo');
const sourceImage=document.querySelector('#sourceImage');
const sourceAudio=document.querySelector('#sourceAudio');
const canvas=document.querySelector('#renderCanvas');
const ctx=canvas.getContext('2d');
const stage=document.querySelector('#videoStage');
const scriptInput=document.querySelector('#scriptInput');
const previewBtn=document.querySelector('#previewBtn');
const exportBtn=document.querySelector('#exportBtn');
const statusPill=document.querySelector('#statusPill');
const toast=document.querySelector('#toast');
let visualUrl='',audioUrl='',visualKind='',animationFrame=0,recorder=null,toastTimer,playbackAudio=sourceAudio;

function notify(message){toast.textContent=message;toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('show'),3000)}
function updateReady(){const ready=Boolean(visualUrl&&audioUrl);previewBtn.disabled=!ready;exportBtn.disabled=!ready;statusPill.textContent=ready?'素材已就绪':'等待素材';statusPill.classList.toggle('ready',ready)}
function revoke(url){if(url)URL.revokeObjectURL(url)}

visualInput.addEventListener('change',()=>{
  const file=visualInput.files?.[0];if(!file)return;revoke(visualUrl);visualUrl=URL.createObjectURL(file);visualKind=file.type.startsWith('image/')?'image':'video';
  document.querySelector('#visualName').textContent=file.name;
  stage.classList.remove('has-image','has-video','rendering');
  if(visualKind==='image'){sourceImage.src=visualUrl;sourceImage.onload=()=>{stage.classList.add('has-image');drawFrame()}}
  else{sourceVideo.src=visualUrl;sourceVideo.onloadedmetadata=()=>{stage.classList.add('has-video');document.querySelector('#durationLabel').textContent=`素材 ${formatTime(sourceVideo.duration)}`;drawFrame()}}
  updateReady();
});

audioInput.addEventListener('change',()=>{const file=audioInput.files?.[0];if(!file)return;revoke(audioUrl);audioUrl=URL.createObjectURL(file);sourceAudio.src=audioUrl;document.querySelector('#audioName').textContent=file.name;sourceAudio.onloadedmetadata=()=>{document.querySelector('#durationLabel').textContent=`口播 ${formatTime(sourceAudio.duration)}`};updateReady()});
scriptInput.addEventListener('input',()=>{document.querySelector('#charCount').textContent=`${scriptInput.value.length} 字`;drawFrame()});

function formatTime(seconds){if(!Number.isFinite(seconds))return'—';const m=Math.floor(seconds/60),s=Math.floor(seconds%60);return`${m}:${String(s).padStart(2,'0')}`}
function linesForCanvas(text,maxChars=17){const result=[];for(const paragraph of text.split(/\n+/)){let line='';for(const char of paragraph){line+=char;if(line.length>=maxChars){result.push(line);line=''}}if(line)result.push(line)}return result.slice(-3)}
function currentCaption(){const duration=playbackAudio.duration;if(!Number.isFinite(duration)||!scriptInput.value.trim())return'';const all=scriptInput.value.trim().split(/(?<=[。！？.!?])\s*|\n+/).filter(Boolean);if(!all.length)return'';const index=Math.min(all.length-1,Math.floor((playbackAudio.currentTime/duration)*all.length));return all[index]||''}
function drawFrame(){
  const w=canvas.width,h=canvas.height;ctx.clearRect(0,0,w,h);
  if(visualKind==='video'&&sourceVideo.readyState>=2){const ratio=Math.max(w/sourceVideo.videoWidth,h/sourceVideo.videoHeight),dw=sourceVideo.videoWidth*ratio,dh=sourceVideo.videoHeight*ratio;ctx.drawImage(sourceVideo,(w-dw)/2,(h-dh)/2,dw,dh)}
  else if(visualKind==='image'&&sourceImage.complete&&sourceImage.naturalWidth){const ratio=Math.max(w/sourceImage.naturalWidth,h/sourceImage.naturalHeight),dw=sourceImage.naturalWidth*ratio,dh=sourceImage.naturalHeight*ratio;ctx.drawImage(sourceImage,(w-dw)/2,(h-dh)/2,dw,dh)}
  else{const gradient=ctx.createLinearGradient(0,0,w,h);gradient.addColorStop(0,'#dad8f7');gradient.addColorStop(1,'#e7edf5');ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);ctx.fillStyle='#6e64e5';ctx.beginPath();ctx.ellipse(w/2,h*.59,w*.3,h*.41,0,Math.PI,Math.PI*2);ctx.fill();ctx.fillStyle='#d7b7a7';ctx.beginPath();ctx.ellipse(w/2,h*.34,w*.17,h*.15,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#393449';ctx.beginPath();ctx.ellipse(w/2,h*.30,w*.18,h*.12,Math.PI,0,Math.PI);ctx.fill()}
  const shade=ctx.createLinearGradient(0,h*.67,0,h);shade.addColorStop(0,'transparent');shade.addColorStop(1,'rgba(10,12,22,.72)');ctx.fillStyle=shade;ctx.fillRect(0,h*.62,w,h*.38);
  const caption=linesForCanvas(currentCaption());if(caption.length){ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 34px "Noto Sans SC", sans-serif';const y=h*.83-(caption.length-1)*24;caption.forEach((line,i)=>{ctx.lineWidth=7;ctx.lineJoin='round';ctx.strokeStyle='rgba(12,14,24,.74)';ctx.strokeText(line,w/2,y+i*48,w-72);ctx.fillStyle='#fff';ctx.fillText(line,w/2,y+i*48,w-72)})}
}
function animate(){drawFrame();animationFrame=requestAnimationFrame(animate)}

previewBtn.addEventListener('click',async()=>{if(!audioUrl)return;playbackAudio=sourceAudio;cancelAnimationFrame(animationFrame);stage.classList.add('rendering');if(visualKind==='video'){sourceVideo.currentTime=0;await sourceVideo.play().catch(()=>{})}sourceAudio.currentTime=0;sourceAudio.play().catch(()=>{});animate();sourceAudio.onended=()=>{sourceVideo.pause();cancelAnimationFrame(animationFrame);drawFrame();stage.classList.remove('rendering')}});

exportBtn.addEventListener('click',async()=>{
  if(!visualUrl||!audioUrl)return;
  if(!window.MediaRecorder||!canvas.captureStream){notify('当前浏览器不支持视频录制，请用最新版 Chrome 或 Edge');return}
  exportBtn.disabled=true;exportBtn.textContent='正在合成…请保持页面打开';
  try{
    cancelAnimationFrame(animationFrame);stage.classList.add('rendering');
    if(visualKind==='video'){sourceVideo.currentTime=0;await sourceVideo.play()}
    const exportAudio=new Audio(audioUrl);exportAudio.preload='auto';await exportAudio.play().catch(()=>{});exportAudio.pause();exportAudio.currentTime=0;playbackAudio=exportAudio;
    const audioCtx=new AudioContext();await audioCtx.resume();const source=audioCtx.createMediaElementSource(exportAudio);const dest=audioCtx.createMediaStreamDestination();source.connect(dest);source.connect(audioCtx.destination);
    const stream=canvas.captureStream(30);dest.stream.getAudioTracks().forEach(track=>stream.addTrack(track));
    const mimeType=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(type=>MediaRecorder.isTypeSupported(type));
    if(!mimeType)throw new Error('当前浏览器不支持 WebM 编码');
    const chunks=[];recorder=new MediaRecorder(stream,{mimeType});recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
    recorder.onstop=()=>{const blob=new Blob(chunks,{type:mimeType}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='my-talking-video.webm';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);notify('视频已导出到下载文件夹');stream.getTracks().forEach(t=>t.stop());audioCtx.close();source.disconnect();sourceAudio.onended=null;sourceVideo.pause();cancelAnimationFrame(animationFrame);stage.classList.remove('rendering');drawFrame();exportBtn.disabled=false;exportBtn.innerHTML='<span>✦</span> 生成并下载视频'};
    exportAudio.onended=()=>{if(recorder?.state==='recording')recorder.stop()};
    exportAudio.currentTime=0;await exportAudio.play();animate();recorder.start();
  }catch(error){console.error(error);notify(error.message||'合成失败，请检查素材后重试');exportBtn.disabled=false;exportBtn.innerHTML='<span>✦</span> 生成并下载视频';stage.classList.remove('rendering')}
});

document.querySelector('#resetBtn').addEventListener('click',()=>{if(recorder?.state==='recording')recorder.stop();cancelAnimationFrame(animationFrame);revoke(visualUrl);revoke(audioUrl);visualUrl='';audioUrl='';visualKind='';visualInput.value='';audioInput.value='';sourceVideo.pause();sourceVideo.removeAttribute('src');sourceImage.removeAttribute('src');sourceAudio.pause();sourceAudio.removeAttribute('src');scriptInput.value='';document.querySelector('#visualName').textContent='选择一段正面视频或照片';document.querySelector('#audioName').textContent='选择你的录音或配音文件';document.querySelector('#charCount').textContent='0 字';document.querySelector('#durationLabel').textContent='时长 —';stage.classList.remove('has-image','has-video','rendering');updateReady();drawFrame();notify('已重置素材')});

drawFrame();
