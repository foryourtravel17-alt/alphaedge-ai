(() => {
'use strict';
const SUPABASE_URL='https://qyeugkptuslyygadwiho.supabase.co';
const SUPABASE_KEY='sb_publishable_PlWFllLeUDKH6xjdCoJnWg_u5lAF4VC';
// Add the Cloudflare Turnstile Site Key here after creating the free widget.
const TURNSTILE_SITE_KEY='REPLACE_WITH_CLOUDFLARE_TURNSTILE_SITE_KEY';
const supabase=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const $=id=>document.getElementById(id);
let captchaToken='',widgetId=null;
function message(value,good=false){$('message').textContent=value;$('message').style.color=good?'var(--green)':'var(--amber)';}
function readyCaptcha(){
 if(!TURNSTILE_SITE_KEY||TURNSTILE_SITE_KEY.startsWith('REPLACE_')){
  $('captchaHint').textContent='Setup required: add the Cloudflare Turnstile Site Key to demo-account.js.';
  $('sendBtn').disabled=true;return;
 }
 const script=document.createElement('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.async=true;script.defer=true;
 script.onload=()=>{widgetId=window.turnstile.render('#turnstileMount',{sitekey:TURNSTILE_SITE_KEY,theme:'dark',callback:token=>{captchaToken=token;$('sendBtn').disabled=false;message('Verification complete. You can request your email code.',true);},'expired-callback':()=>{captchaToken='';$('sendBtn').disabled=true;message('Verification expired. Please complete it again.');},'error-callback':()=>{captchaToken='';$('sendBtn').disabled=true;message('Cloudflare verification could not load. Refresh and try again.');}});};
 script.onerror=()=>message('Cloudflare verification failed to load.');
 document.head.appendChild(script);
}
$('emailForm').addEventListener('submit',async event=>{
 event.preventDefault();const email=$('email').value.trim().toLowerCase();
 if(!captchaToken){message('Complete Cloudflare verification first.');return;}
 $('sendBtn').disabled=true;$('sendBtn').textContent='SENDING CODE…';
 try{
  const {error}=await supabase.auth.signInWithOtp({email,options:{shouldCreateUser:true,captchaToken}});
  if(error)throw error;
  $('emailForm').classList.add('hidden');$('otpForm').classList.remove('hidden');
  $('formTitle').textContent='Check your inbox';$('formHint').textContent='Enter the six-digit code sent to '+email+'. Check spam if it is not visible.';
  message('Verification code sent. It may take a minute to arrive.',true);$('otp').focus();
 }catch(error){message(error.message||'Could not send code. Please retry.');$('sendBtn').disabled=false;if(window.turnstile&&widgetId!==null)window.turnstile.reset(widgetId);}
 $('sendBtn').textContent='SEND VERIFICATION CODE';
});
$('otpForm').addEventListener('submit',async event=>{
 event.preventDefault();const email=$('email').value.trim().toLowerCase(),token=$('otp').value.trim();
 if(!/^\d{6}$/.test(token)){message('Enter the six-digit code from your email.');return;}
 $('verifyBtn').disabled=true;$('verifyBtn').textContent='VERIFYING…';
 try{
  const {data,error}=await supabase.auth.verifyOtp({email,token,type:'email'});
  if(error)throw error;
  if(!data.session||!data.user)throw new Error('Verification did not create a session. Request a new code.');
  location.replace('/investor-demo.html');
 }catch(error){message(error.message||'Code verification failed.');$('verifyBtn').disabled=false;}
 $('verifyBtn').textContent='VERIFY & OPEN DEMO';
});
$('backBtn').addEventListener('click',()=>{ $('otpForm').classList.add('hidden');$('emailForm').classList.remove('hidden');$('formTitle').textContent='Verify your email';$('formHint').textContent='Enter your email. We will send a six-digit verification code.';message('');captchaToken='';$('sendBtn').disabled=true;if(window.turnstile&&widgetId!==null)window.turnstile.reset(widgetId);});
readyCaptcha();
})();