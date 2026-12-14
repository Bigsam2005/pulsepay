import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const supabase = createClient('https://heslbxkglfmheyldshbo.supabase.co', 'sb_publishable_s-olTQcQ6wsILIVOD_lhKA_x4Pcbseo');
function initSupabase() {}



let authMode = 'login';
let currentUser = null;
let profile = null;
let transactions = [];
let pendingAction = null;
let hideBalance = false;
let selectedNetwork = 'MTN';
let selectedPlanIndex = 0;

const dataCatalog = {
  MTN: [
    { name: '1GB SME (30 Days)', regular: 320, pro: 265 },
    { name: '2GB SME (30 Days)', regular: 600, pro: 530 },
    { name: '5GB SME (30 Days)', regular: 1450, pro: 1320 },
    { name: '10GB Corporate (30 Days)', regular: 2850, pro: 2600 }
  ],
  Airtel: [
    { name: '1GB CG (30 Days)', regular: 310, pro: 260 },
    { name: '2GB CG (30 Days)', regular: 600, pro: 520 },
    { name: '5GB CG (30 Days)', regular: 1450, pro: 1300 },
    { name: '10GB CG (30 Days)', regular: 2800, pro: 2580 }
  ],
  Glo: [
    { name: '1.35GB (14 Days)', regular: 480, pro: 440 },
    { name: '2.9GB (30 Days)', regular: 950, pro: 880 },
    { name: '5.8GB (30 Days)', regular: 1900, pro: 1760 },
    { name: '10GB (30 Days)', regular: 2950, pro: 2750 }
  ],
  '9mobile': [
    { name: '1GB (30 Days)', regular: 280, pro: 220 },
    { name: '2GB (30 Days)', regular: 550, pro: 440 },
    { name: '5GB (30 Days)', regular: 1300, pro: 1100 },
    { name: '10GB (30 Days)', regular: 2500, pro: 2200 }
  ]
};

window.switchAuthMode = (mode) => {
  authMode = mode;
  document.getElementById('tabLogin').className = mode === 'login' ? 'auth-tab active' : 'auth-tab';
  document.getElementById('tabSignup').className = mode === 'signup' ? 'auth-tab active' : 'auth-tab';
  document.getElementById('signupFields').classList.toggle('hidden', mode === 'login');
  document.getElementById('authSubmitBtn').textContent = mode === 'login' ? 'Log In' : 'Create Free Account';
};

window.handleAuth = async () => {
    initSupabase();
  if (!supabase) return showToast('Server still loading — tap again in 2 seconds');

  const email = document.getElementById('authEmail').value.trim();
  const password = document.getElementById('authPassword').value.trim();
  if (!email || password.length < 6) return showToast('Enter valid email & 6+ char password');

  const btn = document.getElementById('authSubmitBtn');
  btn.textContent = 'Please wait...';

  if (authMode === 'signup') {
    const fullName = document.getElementById('authName').value.trim() || 'Pulse User';
    const phone = document.getElementById('authPhone').value.trim() || '08000000000';
    const pin = document.getElementById('authPin').value.trim();
    if (pin.length !== 4) {
      btn.textContent = 'Create Free Account';
      return showToast('Please create a 4-digit PIN');
    }

    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) {
      btn.textContent = 'Create Free Account';
      return showToast(error.message);
    }

        if (data.user) {
      const refCode = 'PULSE-' + Math.floor(100 + Math.random() * 900);
      await new Promise(r => setTimeout(r, 800));
      const { error: upErr } = await supabase.from('profiles').upsert({
        id: data.user.id,
        full_name: fullName,
        phone: phone,
        pin: pin,
        balance: 0,
        vault: 0,
        is_pro: false,
        referral_code: refCode
      }, { onConflict: 'id' });
      if (upErr) showToast('PIN Save Error: ' + upErr.message);
      else showToast('🎉 Account created!');
      await loadUserData(data.user);
        }
    
  } else {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      btn.textContent = 'Log In';
      return showToast(error.message);
    }
    await loadUserData(data.user);
  }
  btn.textContent = authMode === 'login' ? 'Log In' : 'Create Free Account';
};

async function loadUserData(user) {
  currentUser = user;
  let { data: prof } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
  
  if (!prof) {
    const refCode = 'PULSE-' + Math.floor(100 + Math.random() * 900);
    const { data: created, error } = await supabase.from('profiles').upsert({
      id: user.id,
      full_name: user.email.split('@')[0],
      phone: '08000000000',
      pin: '1234',
      balance: 0,
      vault: 0,
      is_pro: false,
      referral_code: refCode
    }).select().single();
    if (error) return showToast('DB Error: ' + error.message);
    prof = created;
  }
  profile = prof;
  

  const { data: txs } = await supabase
    .from('transactions')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(15);
  transactions = txs || [];

  document.getElementById('authScreen').classList.add('hidden');
  document.getElementById('mainApp').classList.remove('hidden');
  renderUI();
}

window.logoutUser = async () => {
  await supabase.auth.signOut();
  currentUser = null;
  profile = null;
  document.getElementById('mainApp').classList.add('hidden');
  document.getElementById('authScreen').classList.remove('hidden');
  showToast('Logged out safely');
};

function renderUI() {
  if (!profile) return;
  document.getElementById('userNameDisplay').textContent = profile.full_name;
  document.getElementById('userAvatar').textContent = profile.full_name.charAt(0).toUpperCase();
  document.getElementById('refCodeDisplay').textContent = profile.referral_code || 'PULSE-101';
  document.getElementById('rebuyPhoneText').textContent = profile.phone;

  document.getElementById('balanceDisplay').textContent = hideBalance
    ? '₦ ••••••'
    : '₦' + Number(profile.balance).toLocaleString('en-NG', { minimumFractionDigits: 2 });
  document.getElementById('vaultDisplay').textContent = Number(profile.vault).toLocaleString();

  const proBadge = document.getElementById('proBadge');
  const proBtn = document.getElementById('proActionBtn');
  const rebuyText = document.getElementById('rebuyPriceText');

  if (profile.is_pro) {
    proBadge.classList.remove('hidden');
    proBtn.textContent = 'Active ✓';
    proBtn.style.background = '#10b981';
    proBtn.style.color = '#fff';
    rebuyText.textContent = '₦530 (Pro Rate)';
  } else {
    proBadge.classList.add('hidden');
    proBtn.textContent = 'Upgrade';
    proBtn.style.background = '#fff';
    proBtn.style.color = '#090d16';
    rebuyText.textContent = '₦600';
  }

  const txList = document.getElementById('txList');
  if (transactions.length === 0) {
    txList.innerHTML = '<p style="font-size:12px;color:#64748b;text-align:center;padding:16px;">No transactions yet. Tap "+ Test Fund ₦2k" to start!</p>';
  } else {
    txList.innerHTML = transactions.map(tx => `
      <div class="glass-card" style="display:flex;justify-content:space-between;align-items:center;padding:14px;border-radius:16px;">
        <div>
          <p style="font-size:13px;font-weight:700;">${tx.title}</p>
          <p style="font-size:11px;color:#94a3b8;margin-top:2px;">${tx.sub || ''}</p>
        </div>
        <span style="font-size:13px;font-weight:700;color:${tx.type === 'credit' ? '#34d399' : '#fff'};">
          ${tx.type === 'credit' ? '+' : '-'}₦${Math.abs(tx.amount).toLocaleString()}
        </span>
      </div>
    `).join('');
  }
}

async function recordTransaction(updates, txTitle, txSub, txAmount, txType) {
  const { data: updatedProf, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', currentUser.id)
    .select()
    .single();
  if (error) return showToast('Database sync error');
  profile = updatedProf;

  const { data: newTx } = await supabase
    .from('transactions')
    .insert({ user_id: currentUser.id, title: txTitle, sub: txSub, amount: txAmount, type: txType })
    .select()
    .single();
  if (newTx) transactions.unshift(newTx);
  renderUI();
}

window.toggleBalance = () => {
  hideBalance = !hideBalance;
  document.getElementById('eyeIcon').textContent = hideBalance ? '🙈' : '👁️';
  renderUI();
};

function requestPin(summaryText, actionCallback) {
  pendingAction = actionCallback;
  document.getElementById('pinSummary').textContent = summaryText;
  document.getElementById('pinInput').value = '';
  document.getElementById('pinModal').classList.remove('hidden');
}

window.closePinModal = () => {
  pendingAction = null;
  document.getElementById('pinModal').classList.add('hidden');
};

window.verifyAndExecute = () => {
  const entered = document.getElementById('pinInput').value.trim();
  if (entered !== profile.pin) return showToast('❌ Incorrect 4-digit PIN!');
  const action = pendingAction;
  closePinModal();
  if (action) action();
};

window.toggleProStatus = () => {
  if (profile.is_pro) return showToast('Your PulsePro pass is already active!');
  if (Number(profile.balance) < 1000) return showToast('Insufficient balance for ₦1,000 Pro Pass');

  requestPin('Subscribe to PulsePro (₦1,000/mo)', async () => {
    await recordTransaction(
      { balance: Number(profile.balance) - 1000, is_pro: true },
      'PulsePro Monthly Pass',
      'Wholesale Unlocked',
      1000,
      'debit'
    );
    showToast('🎉 PulsePro Activated!');
  });
};

window.openDataModal = () => {
  document.getElementById('phoneInput').value = profile.phone || '';
  document.getElementById('dataModal').classList.remove('hidden');
  renderInitialPlans();
};

window.closeDataModal = () => document.getElementById('dataModal').classList.add('hidden');

window.selectNetwork = (net) => {
  selectedNetwork = net;
  selectedPlanIndex = 0;
  document.querySelectorAll('.net-btn').forEach(btn => {
    btn.style.borderColor = btn.dataset.net === net ? '#10b981' : 'rgba(255,255,255,0.12)';
    btn.style.color = btn.dataset.net === net ? '#34d399' : '#cbd5e1';
  });
  renderInitialPlans();
};

function renderInitialPlans() {
  const plans = dataCatalog[selectedNetwork];
  const container = document.getElementById('plansContainer');
  if (!container) return;
  container.innerHTML = plans.map((p, idx) => {
    const activePrice = profile?.is_pro ? p.pro : p.regular;
    const isSelected = idx === selectedPlanIndex;
    return `
      <button onclick="selectPlan(${idx})" style="padding:12px;border-radius:12px;border:1px solid ${isSelected ? '#10b981' : 'rgba(255,255,255,0.12)'};background:${isSelected ? 'rgba(16,185,129,0.15)' : '#090d16'};color:#fff;text-align:left;">
        <p style="font-size:12px;font-weight:700;">${p.name}</p>
        <p style="font-size:14px;font-weight:800;color:#34d399;margin-top:4px;">₦${activePrice}</p>
      </button>
    `;
  }).join('');
}

window.selectPlan = (idx) => {
  selectedPlanIndex = idx;
  renderInitialPlans();
};

async function executeVtuPurchase(network, planId, planName, phone, price, pin) {
  showToast('⏳ Processing ' + network + ' ' + planName + '...');
  const { data, error } = await supabase.functions.invoke('buy-data4', {
    body: { network, planId, planName, phone, amount: price, pin }
  });

  if (error || !data?.success) {
    let msg = data?.error || error?.message || 'Transaction failed';
    try {
      if (error?.context) {
        const errBody = await error.context.json();
        if (errBody?.error) msg = errBody.error;
      }
    } catch (_) {}
    return showToast('❌ ' + msg);
  }

  profile.balance = data.newBalance;
  await loadUserData(currentUser);
  showToast('🎉 ' + network + ' ' + planName + ' sent to ' + phone + '!');
}

window.confirmDataPurchase = () => {
  const phone = document.getElementById('phoneInput').value.trim();
  if (phone.length < 10) return showToast('Enter a valid phone number');
  const plan = dataCatalog[selectedNetwork][selectedPlanIndex];
  const price = profile.is_pro ? plan.pro : plan.regular;
  if (Number(profile.balance) < price) return showToast('Insufficient balance');

  closeDataModal();
  requestPin(`Buy ${selectedNetwork} ${plan.name} (₦${price})`, async () => {
    const pin = document.getElementById('pinInput').value;
    const planId = `${selectedNetwork.toLowerCase()}-${plan.name.split(' ')[0].toLowerCase()}`;
    await executeVtuPurchase(selectedNetwork, planId, plan.name, phone, price, pin);
  });
};

window.quickRebuy = () => {
  const price = profile.is_pro ? 530 : 600;
  if (Number(profile.balance) < price) return showToast('Insufficient balance');
  requestPin(`1-Tap Rebuy: MTN 2GB (₦${price})`, async () => {
    const pin = document.getElementById('pinInput').value;
    await executeVtuPurchase('MTN', 'mtn-2gb', '2GB SME', profile.phone, price, pin);
  });
};


window.lockToVault = () => {
  if (Number(profile.balance) < 500) return showToast('Need at least ₦500 to lock in Vault');
  requestPin('Lock ₦500 into Data Vault', async () => {
    await recordTransaction(
      { balance: Number(profile.balance) - 500, vault: Number(profile.vault) + 500 },
      'Locked in Data Vault',
      'Protected Savings',
      500,
      'debit'
    );
    showToast('🔒 ₦500 locked in Data Vault!');
  });
};

window.openFundModal = () => {
  document.getElementById('fundAmountInput').value = '';
  document.getElementById('fundModal').classList.remove('hidden');
};

window.closeFundModal = () => {
  document.getElementById('fundModal').classList.add('hidden');
};

window.setFundAmount = (amt) => {
  document.getElementById('fundAmountInput').value = amt;
};

window.payWithPaystack = () => {
  const amount = Number(document.getElementById('fundAmountInput').value);
  if (!amount || amount < 100) return showToast('Enter at least ₦100');

  const launch = () => {
    closeFundModal();
    const handler = window.PaystackPop.setup({
      key: 'pk_test_c535c255fc3c061d09348fc5f15d4ce2d7cf3b26',
      email: currentUser.email,
      amount: amount * 100,
      currency: 'NGN',
      ref: 'PULSE_' + Date.now(),
      callback: function (response) {
        recordTransaction(
          { balance: Number(profile.balance) + amount },
          'Wallet Funded (Paystack)',
          'Ref: ' + response.reference,
          amount,
          'credit'
        );
        showToast('🎉 ₦' + amount.toLocaleString() + ' added to wallet!');
      },
      onClose: function () {
        showToast('Payment cancelled');
      }
    });
    handler.openIframe();
  };

  if (window.PaystackPop) return launch();
  showToast('Loading Paystack...');
  const s = document.createElement('script');
  s.src = ['https://', 'js.', 'paystack.', 'co/v1/inline.js'].join('');
  s.onload = launch;
  document.body.appendChild(s);
};


window.copyAcc = () => {
  navigator.clipboard?.writeText(profile?.referral_code || 'PULSE');
  showToast('Referral code copied!');
};

window.showToast = (msg) => {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.remove('hidden');
  setTimeout(() => toast.classList.add('hidden'), 2800);
};
initSupabase();
supabase.auth.getSession().then(({ data: { session } }) => {
  if (session?.user) loadUserData(session.user);
});
