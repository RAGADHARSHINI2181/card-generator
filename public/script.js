// script.js
/* ---------- Utility ---------- */
function showToast(msg, error = false) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.style.background = error ? '#c62828' : '#2e7d32';
  toast.className = 'toast show';
  setTimeout(() => { toast.className = 'toast hidden'; }, 3000);
}

/* ---------- State ---------- */
const state = {
  id: null,
  name: '',
  title: '',
  avatar: '',
  background: '',
  social: {},
  tags: [],
  theme: 'Ocean',
};

/* ---------- DOM References ---------- */
const form = document.getElementById('cardForm');
const preview = document.getElementById('previewCard');
const tagEntry = document.getElementById('tagEntry');
const tagContainer = document.getElementById('tagContainer');
const toastEl = document.getElementById('toast');
const themeSelect = document.getElementById('themeSelect');

/* ---------- Render Functions ---------- */
function renderPreview() {
  preview.setAttribute('data-theme', state.theme);
  preview.innerHTML = `
    <div class="header" style="background-image:url('${state.background}')">
      <img class="avatar" src="${state.avatar}" alt="${state.name}" />
    </div>
    <div class="body">
      <h2>${state.name}</h2>
      <p>${state.title}</p>
      <div class="tags">${state.tags.map(t=>`<span class="chip">${t}</span>`).join('')}</div>
      <div class="social">${Object.entries(state.social).map(([k,v])=>`<a href="${v}" class="social-btn" aria-label="${k}" target="_blank">${k}</a>`).join('')}</div>
      <button id="downloadBtn">Download PNG</button>
      <button id="copyLinkBtn">Copy Shareable Link</button>
    </div>
  `;
  // attach button handlers
  const dlBtn = document.getElementById('downloadBtn');
  const cpBtn = document.getElementById('copyLinkBtn');
  if (dlBtn) dlBtn.onclick = () => {
    html2canvas(preview).then(canvas => {
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `${state.name.replace(/\s+/g,'_')}_card.png`;
      a.click();
    });
  };
  if (cpBtn) cpBtn.onclick = () => {
    if (!state.id) { showToast('Save the card first to get a link', true); return; }
    const url = `${location.origin}/card/${state.id}`;
    navigator.clipboard.writeText(url).then(() => showToast('Link copied!'));
  };
}

function updateTagChips() {
  tagContainer.innerHTML = state.tags.map((t,i)=>`
    <span class="chip" data-index="${i}">${t}<span class="close" aria-label="remove" style="margin-left:4px;cursor:pointer;">×</span></span>
  `).join('');
  tagContainer.querySelectorAll('.close').forEach(btn=>{
    btn.onclick = () => {
      const idx = btn.parentElement.dataset.index;
      state.tags.splice(idx,1);
      updateTagChips();
      renderPreview();
    };
  });
}

/* ---------- Event Listeners ---------- */
form && form.addEventListener('input', e => {
  const { id, value } = e.target;
  if (['name','title','avatar','background'].includes(id)) {
    state[id] = value;
  } else if (e.target.classList.contains('social-input')) {
    const key = e.target.dataset.key;
    state.social[key] = value;
  }
  renderPreview();
});

themeSelect && themeSelect.addEventListener('change', e => {
  state.theme = e.target.value;
  renderPreview();
});

tagEntry && tagEntry.addEventListener('keydown', e => {
  if (e.key === 'Enter' && tagEntry.value.trim()) {
    e.preventDefault();
    if (state.tags.length >= 6) {
      showToast('Maximum 6 tags allowed', true);
      return;
    }
    state.tags.push(tagEntry.value.trim());
    tagEntry.value = '';
    updateTagChips();
    renderPreview();
  }
});

form && form.addEventListener('submit', async e => {
  e.preventDefault();
  const payload = {
    name: state.name,
    title: state.title,
    avatar: state.avatar,
    background: state.background,
    social: state.social,
    tags: state.tags,
    theme: state.theme,
  };
  try {
    const resp = await fetch('/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.error || 'Error');
    state.id = data.id;
    showToast('Card saved! 🎉');
    renderPreview();
    loadGallery(); // refresh recent cards
  } catch (err) {
    showToast(err.message, true);
  }
});

/* ---------- Gallery ---------- */
async function loadGallery() {
  const container = document.getElementById('gallery');
  if (!container) return;
  const resp = await fetch('/api/profiles');
  const profiles = await resp.json();
  const recent = profiles.slice(0,6);
  container.innerHTML = recent.map(p=>`
    <div class="mini-card" data-id="${p.id}">
      <img src="${p.avatar}" alt="${p.name}" />
      <h4>${p.name}</h4>
      <button class="del-btn" aria-label="Delete">🗑️</button>
    </div>
  `).join('');
  container.querySelectorAll('.del-btn').forEach(btn=>{
    btn.onclick = async ev => {
      const id = ev.target.closest('.mini-card').dataset.id;
      if (confirm('Delete this card?')) {
        const r = await fetch(`/api/profile/${id}`, { method: 'DELETE' });
        if (r.ok) { showToast('Deleted'); loadGallery(); }
        else { const err = await r.json(); showToast(err.error, true); }
      }
    };
  });
}

/* ---------- Shared Card Rendering (card.html) ---------- */
if (location.pathname.startsWith('/card/')) {
  const id = location.pathname.split('/').pop();
  fetch(`/api/profile/${id}`).then(r=>r.json()).then(profile=>{
    const container = document.getElementById('sharedContainer') || document.body;
    container.innerHTML = `
      <div class="card" data-theme="${profile.theme}">
        <div class="header" style="background-image:url('${profile.background}')">
          <img class="avatar" src="${profile.avatar}" alt="${profile.name}" />
        </div>
        <div class="body">
          <h2>${profile.name}</h2>
          <p>${profile.title}</p>
          <div class="tags">${profile.tags.map(t=>`<span class="chip">${t}</span>`).join('')}</div>
          <div class="social">${Object.entries(profile.social||{}).map(([k,v])=>`<a href="${v}" class="social-btn" aria-label="${k}" target="_blank">${k}</a>`).join('')}</div>
        </div>
      </div>
    `;
  }).catch(()=>{ document.body.innerHTML = '<h2>❗️ Profile not found</h2>'; });
}

/* ---------- Init ---------- */
renderPreview();
loadGallery();
