// Login / sign-up. Accounts are stored in this browser's localStorage (demo-grade, no server).
(function () {
  const $ = (id) => document.getElementById(id);
  const getUsers = () => JSON.parse(localStorage.getItem('ft_users') || '{}');

  if (localStorage.getItem('ft_session') && getUsers()[localStorage.getItem('ft_session')]) {
    location.replace('app.html');
    return;
  }

  async function hash(text) {
    try {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    } catch (e) {
      let h = 5381; for (let i = 0; i < text.length; i++) h = ((h << 5) + h) + text.charCodeAt(i);
      return 'x' + (h >>> 0).toString(16);
    }
  }

  function showTab(signup) {
    $('loginForm').hidden = signup;
    $('signupForm').hidden = !signup;
    $('tabLogin').classList.toggle('active', !signup);
    $('tabSignup').classList.toggle('active', signup);
    $('loginErr').textContent = $('signErr').textContent = '';
  }
  $('tabLogin').onclick = () => showTab(false);
  $('tabSignup').onclick = () => showTab(true);
  $('toSignup').onclick = (e) => { e.preventDefault(); showTab(true); };
  $('toLogin').onclick = (e) => { e.preventDefault(); showTab(false); };

  $('signupForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('signName').value.trim();
    const email = $('signEmail').value.trim().toLowerCase();
    const p1 = $('signPass').value, p2 = $('signPass2').value;
    const err = $('signErr');
    if (p1 !== p2) { err.textContent = 'Passwords do not match.'; return; }
    const users = getUsers();
    if (users[email]) { err.textContent = 'This email is already registered. Please log in.'; return; }
    users[email] = { name, hash: await hash(p1) };
    localStorage.setItem('ft_users', JSON.stringify(users));
    localStorage.setItem('ft_session', email);
    location.replace('app.html');
  });

  $('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('loginEmail').value.trim().toLowerCase();
    const users = getUsers();
    const err = $('loginErr');
    if (!users[email]) { err.textContent = 'No account found for this email. Create one first.'; return; }
    if (users[email].hash !== await hash($('loginPass').value)) { err.textContent = 'Wrong password. Try again.'; return; }
    localStorage.setItem('ft_session', email);
    location.replace('app.html');
  });
})();
