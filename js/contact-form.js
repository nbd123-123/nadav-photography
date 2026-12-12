// טופס צור קשר – שליחה ב-AJAX ל-FormSubmit, בלי לעזוב את הדף
(function(){
const f=document.getElementById('cform');if(!f)return;
const st=document.getElementById('fstat'),btn=f.querySelector('.fsend');
const EP='https://formsubmit.co/ajax/nadavbd1@gmail.com';
const name=f.elements.name,phone=f.elements.phone,email=f.elements.email;
function bad(el,on){el.classList.toggle('bad',on);if(on)el.setAttribute('aria-invalid','true');else el.removeAttribute('aria-invalid')}
function say(msg,kind){st.textContent=msg;st.className='fstat'+(kind?' '+kind:'')}
[name,phone,email].forEach(el=>el.addEventListener('input',()=>bad(el,false)));
f.addEventListener('submit',async e=>{
  e.preventDefault();
  const n=name.value.trim(),p=phone.value.trim(),m=email.value.trim();
  const digits=p.replace(/\D/g,'');
  const errs=[];
  bad(name,!n);if(!n)errs.push(name);
  const pok=digits.length>=9&&digits.length<=15;bad(phone,!pok);if(!pok)errs.push(phone);
  const eok=!m||/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(m);bad(email,!eok);if(!eok)errs.push(email);
  if(errs.length){say(!n||!pok?'נא למלא שם ומספר טלפון תקין'+(eok?'':', ולבדוק את כתובת המייל'):'כתובת המייל לא תקינה','err');errs[0].focus();return}
  if(f.elements._honey.value)return; // בוט
  btn.disabled=true;const label=btn.textContent;btn.textContent='שולח...';say('שולח את הפנייה...','');
  const data={name:n,phone:p,email:m,message:f.elements.message.value.trim(),_subject:'פנייה חדשה מאתר הצילום',_template:'table',_captcha:'false',_honey:''};
  try{
    const r=await fetch(EP,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(data)});
    const j=await r.json().catch(()=>({}));
    const ok=r.ok&&(j.success===true||j.success==='true');
    if(ok){f.reset();say('תודה! הפנייה התקבלה, אחזור אליכם בהקדם.','ok')}
    else if(/activat/i.test(j.message||'')){say('הטופס עדיין לא הופעל. אפשר לפנות בינתיים במייל או באינסטגרם.','err')}
    else throw new Error(j.message||r.status);
  }catch(err){say('משהו השתבש בשליחה. אפשר לנסות שוב או לשלוח מייל ל-nadavbd1@gmail.com','err')}
  finally{btn.disabled=false;btn.textContent=label}
});
})();
