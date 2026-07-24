(function () {
  'use strict';

  /* ===================================================================
     STORAGE HELPERS
     All data lives in localStorage under the `mrip_` namespace.
     This simulates a backend so the flows are genuinely interactive
     until a real API is connected.
  =================================================================== */
  var DB_KEY = 'mrip_applicants';
  var ACCOUNTS_KEY = 'mrip_accounts';
  var SESSION_KEY = 'mrip_session';

  function getApplicants() {
    try {
      var raw = localStorage.getItem(DB_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) { return []; }
  }
  function saveApplicants(list) {
    try { localStorage.setItem(DB_KEY, JSON.stringify(list)); } catch (e) { /* ignore */ }
  }
  function getAccounts() {
    try {
      var raw = localStorage.getItem(ACCOUNTS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) { return []; }
  }
  function saveAccounts(list) {
    try { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list)); } catch (e) { /* ignore */ }
  }
  function getSession() {
    try {
      var raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function setSession(data) {
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(data)); } catch (e) { /* ignore */ }
  }
  function clearSession() {
    try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ }
  }

  function genRef() {
    return 'MRIP-APP-' + Math.random().toString(36).slice(2, 8).toUpperCase();
  }

  function simpleHash(str) {
    // Not real security — this is a front-end demo standing in for a backend.
    var hash = 0;
    for (var i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    return String(hash);
  }

  var SECTION_MAP = { Tadrij: 'TDR', AwwalIdadi: 'IDD', ThaniIdadi: 'IDD', ThalithIdadi: 'IDD', RabiIdadi: 'IDD', ThanawiAwwal: 'THN', ThanawiThani: 'THN', ThanawiThalith: 'THN' };

  function generateMatric(section, year, existingList) {
    var yy = String(year).slice(-2);
    var count = existingList.filter(function (a) { return a.matricSection === section && a.matricYear === yy; }).length + 1;
    var seq = String(count).padStart(4, '0');
    return 'MDU/' + yy + '/' + section + '/' + seq;
  }

  /* ===================================================================
     APPLY PAGE
  =================================================================== */
  var applyForm = document.getElementById('applyForm');
  if (applyForm) {
    var STEP_COUNT = 5;
    var currentStep = 1;
    var stepEls = document.querySelectorAll('.apply-step');
    var panelEls = document.querySelectorAll('.apply-panel[data-panel]');

    function showStep(n) {
      currentStep = n;
      panelEls.forEach(function (p) {
        p.classList.toggle('is-active', Number(p.getAttribute('data-panel')) === n);
      });
      stepEls.forEach(function (s) {
        var stepNum = Number(s.getAttribute('data-step'));
        s.classList.toggle('is-active', stepNum === n);
        s.classList.toggle('is-done', stepNum < n);
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (n === 5) buildReview();
    }

    function currentPanel() {
      return document.querySelector('.apply-panel[data-panel="' + currentStep + '"]');
    }

    function validatePanel(panel) {
      var valid = true;
      var fields = panel.querySelectorAll('input[required], select[required]');
      fields.forEach(function (f) {
        var errorEl = f.closest('.field') ? f.closest('.field').querySelector('.field-error') : null;
        var msg = '';

        if (f.type === 'checkbox') {
          if (!f.checked) { msg = 'This is required.'; }
        } else if (f.type === 'radio') {
          // radios validated as a group below
        } else if (!f.value || !f.value.trim()) {
          msg = 'This field is required.';
        } else if (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.value)) {
          msg = 'Enter a valid email address.';
        } else if (f.name === 'password' && f.value.length < 8) {
          msg = 'Password must be at least 8 characters.';
        } else if (f.name === 'confirmPassword') {
          var pw = panel.querySelector('input[name="password"]');
          if (pw && f.value !== pw.value) { msg = 'Passwords do not match.'; }
        }

        if (msg) {
          valid = false;
          f.classList.add('has-error');
          if (errorEl) errorEl.textContent = msg;
        } else {
          f.classList.remove('has-error');
          if (errorEl) errorEl.textContent = '';
        }
      });

      // Special case: email uniqueness on step 1
      if (panel.getAttribute('data-panel') === '1') {
        var emailField = panel.querySelector('input[name="email"]');
        if (emailField && emailField.value) {
          var exists = getApplicants().some(function (a) { return a.email.toLowerCase() === emailField.value.toLowerCase(); });
          if (exists) {
            valid = false;
            emailField.classList.add('has-error');
            var err = emailField.closest('.field').querySelector('.field-error');
            if (err) err.textContent = 'An account with this email already exists. Try logging in instead.';
          }
        }
      }

      return valid;
    }

    document.querySelectorAll('[data-next]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var panel = currentPanel();
        if (!validatePanel(panel)) return;
        if (currentStep < STEP_COUNT) showStep(currentStep + 1);
      });
    });
    document.querySelectorAll('[data-prev]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (currentStep > 1) showStep(currentStep - 1);
      });
    });

    // Existing-student conditional block
    var existingRadios = applyForm.querySelectorAll('input[name="existingStudent"]');
    var existingBlock = document.getElementById('existingStudentBlock');
    existingRadios.forEach(function (r) {
      r.addEventListener('change', function () {
        existingBlock.classList.toggle('is-shown', r.value === 'yes' && r.checked);
      });
    });

    function buildReview() {
      var grid = document.getElementById('reviewGrid');
      var fd = new FormData(applyForm);
      var classSelect = document.getElementById('classApplied');
      var classLabel = classSelect.options[classSelect.selectedIndex] ? classSelect.options[classSelect.selectedIndex].text : '—';

      var rows = [
        ['Full Name', fd.get('fullName')],
        ['Email', fd.get('email')],
        ['Phone', fd.get('phone')],
        ['Gender', fd.get('gender')],
        ['Date of Birth', fd.get('dob')],
        ['Address', fd.get('address')],
        ["Father's Name", fd.get('fatherName') || '—'],
        ["Guardian Phone", fd.get('guardianPhone')],
        ['Class Applying For', classLabel],
        ['Previously Enrolled?', fd.get('existingStudent') === 'yes' ? 'Yes' : 'No']
      ];

      grid.innerHTML = rows.map(function (r) {
        return '<div class="review-item"><dt>' + r[0] + '</dt><dd>' + (r[1] || '—') + '</dd></div>';
      }).join('');
    }

    applyForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var panel = currentPanel();
      if (!validatePanel(panel)) return;

      var fd = new FormData(applyForm);
      var classSelect = document.getElementById('classApplied');
      var selectedOption = classSelect.options[classSelect.selectedIndex];
      var section = selectedOption ? selectedOption.getAttribute('data-section') : 'TDR';
      var year = new Date().getFullYear();

      var applicants = getApplicants();
      var record = {
        id: 'app_' + Date.now(),
        ref: genRef(),
        fullName: fd.get('fullName'),
        email: fd.get('email'),
        phone: fd.get('phone'),
        passwordHash: simpleHash(fd.get('password')),
        arabicName: fd.get('arabicName') || '',
        gender: fd.get('gender'),
        dob: fd.get('dob'),
        address: fd.get('address'),
        fatherName: fd.get('fatherName') || '',
        motherName: fd.get('motherName') || '',
        guardianPhone: fd.get('guardianPhone'),
        classApplied: fd.get('classApplied'),
        classLabel: selectedOption ? selectedOption.text : '',
        existingStudent: fd.get('existingStudent'),
        matricSection: section,
        matricYear: String(year).slice(-2),
        status: 'Pending Verification',
        submittedAt: new Date().toISOString()
      };

      applicants.push(record);
      saveApplicants(applicants);

      // Log the applicant in immediately
      setSession({ role: 'applicant', id: record.id, name: record.fullName, ref: record.ref });

      document.getElementById('successRef').textContent = 'Reference: ' + record.ref;
      panelEls.forEach(function (p) { p.classList.remove('is-active'); });
      document.getElementById('applySteps').style.display = 'none';
      document.getElementById('successPanel').style.display = 'block';
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    showStep(1);
  }

  /* ===================================================================
     LOGIN PAGE
  =================================================================== */
  var loginForm = document.getElementById('loginForm');
  if (loginForm) {
    var roleTabs = document.querySelectorAll('.role-tab');
    var selectedRole = 'applicant';
    var loginIdLabel = document.getElementById('loginIdLabel');
    var loginIdInput = document.getElementById('loginIdInput');
    var roleHint = document.getElementById('roleHint');
    var loginFooter = document.getElementById('loginFooter');

    var ROLE_CONFIG = {
      applicant: { idLabel: 'Email Address', idType: 'email', hint: "Log in with the email and password you used to register your applicant account.", footer: 'New applicant? <a href="apply.html">Start your application</a>' },
      student: { idLabel: 'Matric Number', idType: 'text', hint: 'Students log in with their permanent matric number (e.g. MDU/26/IDD/0001), issued after admission approval.', footer: "Haven't activated your account? <a href=\"register.html?role=student\">Activate it here</a>" },
      parent: { idLabel: 'Email Address', idType: 'email', hint: "Link your account to your child's matric number to follow their progress.", footer: 'New parent account? <a href="register.html?role=parent">Register here</a>' },
      teacher: { idLabel: 'Email Address', idType: 'email', hint: 'Teacher accounts are issued by the Administrator — you cannot self-register.', footer: "Don't have an account? <a href=\"register.html?role=teacher\">Request access</a>" },
      classteacher: { idLabel: 'Email Address', idType: 'email', hint: 'Class Teacher accounts are issued by the Administrator — you cannot self-register.', footer: "Don't have an account? <a href=\"register.html?role=classteacher\">Request access</a>" },
      bursar: { idLabel: 'Email Address', idType: 'email', hint: 'Bursar accounts are issued by the Super Administrator.', footer: "Don't have an account? <a href=\"register.html?role=bursar\">Request access</a>" },
      admin: { idLabel: 'Email Address', idType: 'email', hint: 'Administrator accounts are issued by the Super Administrator.', footer: "Don't have an account? <a href=\"register.html?role=admin\">Request access</a>" }
    };

    function applyRole(role) {
      selectedRole = role;
      roleTabs.forEach(function (t) { t.classList.toggle('is-active', t.getAttribute('data-role') === role); });
      var cfg = ROLE_CONFIG[role];
      loginIdLabel.textContent = cfg.idLabel;
      loginIdInput.type = cfg.idType;
      roleHint.textContent = cfg.hint;
      loginFooter.innerHTML = cfg.footer;
      document.getElementById('loginError').classList.remove('is-shown');
    }

    roleTabs.forEach(function (tab) {
      tab.addEventListener('click', function () { applyRole(tab.getAttribute('data-role')); });
    });

    loginForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var fd = new FormData(loginForm);
      var loginId = (fd.get('loginId') || '').trim();
      var password = fd.get('password') || '';
      var errorBox = document.getElementById('loginError');
      errorBox.classList.remove('is-shown');

      if (!loginId || !password) {
        errorBox.textContent = 'Please enter your credentials.';
        errorBox.classList.add('is-shown');
        return;
      }

      if (selectedRole === 'applicant') {
        var applicants = getApplicants();
        var match = applicants.find(function (a) { return a.email.toLowerCase() === loginId.toLowerCase(); });
        if (!match || match.passwordHash !== simpleHash(password)) {
          errorBox.textContent = 'Incorrect email or password. New here? Create an account first.';
          errorBox.classList.add('is-shown');
          return;
        }
        setSession({ role: 'applicant', id: match.id, name: match.fullName, ref: match.ref });
        window.location.href = 'dashboard.html';
        return;
      }

      if (selectedRole === 'student' || selectedRole === 'parent') {
        var storedUsers = [];
        try {
          var raw = localStorage.getItem('mrip_users');
          storedUsers = raw ? JSON.parse(raw) : [];
        } catch (e) { storedUsers = []; }

        var userMatch;
        if (selectedRole === 'student') {
          userMatch = storedUsers.find(function (u) { return u.role === 'student' && u.matric.toUpperCase() === loginId.trim().toUpperCase(); });
        } else {
          userMatch = storedUsers.find(function (u) { return u.role === 'parent' && u.email.toLowerCase() === loginId.trim().toLowerCase(); });
        }

        if (!userMatch || userMatch.passwordHash !== simpleHash(password)) {
          errorBox.innerHTML = 'No matching account found. <a href="register.html?role=' + selectedRole + '" class="text-link">Create one here</a>.';
          errorBox.classList.add('is-shown');
          return;
        }
        setSession({ role: selectedRole, id: (userMatch.matric || userMatch.email), name: userMatch.fullName || userMatch.childName, matric: userMatch.matric, childName: userMatch.childName, childMatric: userMatch.childMatric, classLabel: userMatch.classLabel });
        window.location.href = 'dashboard.html';
        return;
      }

      if (selectedRole === 'admin') {
        var storedAdmin = null;
        try {
          var rawAdmin = localStorage.getItem('mrip_admin');
          storedAdmin = rawAdmin ? JSON.parse(rawAdmin) : null;
        } catch (e) { storedAdmin = null; }

        if (!storedAdmin) {
          errorBox.innerHTML = 'No Administrator account exists yet for this school. <a href="register.html?role=admin" class="text-link">Set one up here</a>.';
          errorBox.classList.add('is-shown');
          return;
        }
        if (storedAdmin.email.toLowerCase() !== loginId.trim().toLowerCase() || storedAdmin.passwordHash !== simpleHash(password)) {
          errorBox.textContent = 'Incorrect email or password.';
          errorBox.classList.add('is-shown');
          return;
        }
        setSession({ role: 'admin', id: storedAdmin.email, name: storedAdmin.fullName });
        window.location.href = 'dashboard.html';
        return;
      }

      // Staff roles (Teacher / Class Teacher / Bursar): accounts are issued by
      // the school, not self-created, so there is no local store to check yet.
      // Point clearly to the request-access flow instead of pretending any
      // password would work.
      errorBox.innerHTML = STAFF_ROLE_LABELS_LOGIN[selectedRole] + ' accounts are issued by the school administration. If you don\'t have credentials yet, <a href="register.html?role=' + selectedRole + '" class="text-link">request access here</a>.';
      errorBox.classList.add('is-shown');
    });

    var STAFF_ROLE_LABELS_LOGIN = { teacher: 'Teacher', classteacher: 'Class Teacher', bursar: 'Bursar', admin: 'Administrator' };

    applyRole('applicant');

    // Pre-select role from ?role= query param (used by homepage portal links)
    var params = new URLSearchParams(window.location.search);
    var requestedRole = params.get('role');
    if (requestedRole && ROLE_CONFIG[requestedRole]) {
      applyRole(requestedRole);
    }
  }

  /* ===================================================================
     DASHBOARD PAGE
  =================================================================== */
  var dashGrid = document.getElementById('dashGrid');
  if (dashGrid) {
    var session = getSession();
    if (!session) {
      window.location.href = 'login.html';
      return;
    }

    var roleLabels = {
      applicant: 'Applicant Portal', student: 'Student Portal', parent: 'Parent Portal',
      teacher: 'Teacher Portal', classteacher: 'Class Teacher Portal', bursar: 'Bursar Portal', admin: 'Administrator Portal'
    };
    document.getElementById('dashRoleLabel').textContent = roleLabels[session.role] || 'Dashboard';
    document.getElementById('dashUserName').textContent = session.name;
    document.getElementById('dashWelcome').textContent = 'Welcome, ' + session.name.split(' ')[0];

    document.getElementById('logoutLink').addEventListener('click', function (e) {
      e.preventDefault();
      clearSession();
      window.location.href = 'login.html';
    });

    if (session.role === 'applicant') {
      var applicants = getApplicants();
      var record = applicants.find(function (a) { return a.id === session.id; });

      document.getElementById('dashSubtext').textContent = record
        ? 'Track your application status below.'
        : 'We could not find your application record.';

      if (record) {
        var statusClass = record.status === 'Verified' ? 'status-verified' : record.status === 'Rejected' ? 'status-rejected' : 'status-pending';
        dashGrid.innerHTML =
          '<div class="dash-card"><h3>Application Reference</h3><div class="dash-stat" style="font-size:1.15rem;">' + record.ref + '</div></div>' +
          '<div class="dash-card"><h3>Payment Status</h3><span class="status-badge ' + statusClass + '">' + record.status + '</span></div>' +
          '<div class="dash-card"><h3>Class Applied For</h3><div class="dash-stat" style="font-size:1.15rem;">' + record.classLabel + '</div></div>' +
          '<div class="dash-card dash-card-wide">' +
            '<h3>Application Summary</h3>' +
            '<table class="dash-table">' +
              '<tr><th>Full Name</th><td>' + record.fullName + '</td></tr>' +
              '<tr><th>Email</th><td>' + record.email + '</td></tr>' +
              '<tr><th>Phone</th><td>' + record.phone + '</td></tr>' +
              '<tr><th>Submitted</th><td>' + new Date(record.submittedAt).toLocaleString() + '</td></tr>' +
            '</table>' +
          '</div>' +
          '<div class="dash-card dash-card-wide notice notice-info" style="margin:0;">Your admission fee payment is pending verification by the Bursar. You will receive an email once your application has been reviewed and, if approved, your permanent matric number will be issued automatically.</div>';
      } else {
        dashGrid.innerHTML = '<div class="dash-card dash-card-wide notice notice-error" style="margin:0;">No application record found for this session.</div>';
      }
    } else if (session.role === 'student') {
      document.getElementById('dashSubtext').textContent = 'Welcome back to your student dashboard.';
      dashGrid.innerHTML =
        '<div class="dash-card"><h3>Matric Number</h3><div class="dash-stat" style="font-size:1.15rem;">' + session.matric + '</div></div>' +
        '<div class="dash-card"><h3>Current Class</h3><div class="dash-stat" style="font-size:1.15rem;">' + (session.classLabel || '—') + '</div></div>' +
        '<div class="dash-card"><h3>Fee Status</h3><span class="status-badge status-pending">Pending Verification</span></div>' +
        '<div class="dash-card dash-card-wide notice notice-info" style="margin:0;">Attendance, results, and timetable modules will appear here once connected to the school\'s academic records system.</div>';
    } else if (session.role === 'parent') {
      document.getElementById('dashSubtext').textContent = "Following " + (session.childName || 'your child') + "'s progress.";
      dashGrid.innerHTML =
        '<div class="dash-card"><h3>Child</h3><div class="dash-stat" style="font-size:1.15rem;">' + (session.childName || '—') + '</div></div>' +
        '<div class="dash-card"><h3>Matric Number</h3><div class="dash-stat" style="font-size:1.15rem;">' + (session.childMatric || '—') + '</div></div>' +
        '<div class="dash-card"><h3>Fee Status</h3><span class="status-badge status-pending">Pending Verification</span></div>' +
        '<div class="dash-card dash-card-wide notice notice-info" style="margin:0;">Attendance, results, and fee receipts will appear here once connected to the school\'s records system.</div>';
    } else if (session.role === 'admin') {
      renderAdminDashboard();
    } else {
      // Preview dashboards for roles without a live backend yet
      document.getElementById('dashSubtext').textContent = 'This is a preview dashboard with sample data — live data will appear once this role is connected to the school\'s records.';
      dashGrid.innerHTML =
        '<div class="dash-card dash-card-wide notice notice-gold" style="margin:0 0 4px;"><strong>Preview mode</strong><p>' + (roleLabels[session.role] || 'This portal') + ' isn\'t connected to live school data yet. What you see below is sample content showing the intended layout.</p></div>' +
        '<div class="dash-card"><h3>Sample Metric</h3><div class="dash-stat">—</div><div class="dash-stat-label">Awaiting data</div></div>' +
        '<div class="dash-card"><h3>Sample Metric</h3><div class="dash-stat">—</div><div class="dash-stat-label">Awaiting data</div></div>' +
        '<div class="dash-card"><h3>Sample Metric</h3><div class="dash-stat">—</div><div class="dash-stat-label">Awaiting data</div></div>';
    }

    function getReqs() {
      try { var raw = localStorage.getItem('mrip_staff_requests'); return raw ? JSON.parse(raw) : []; } catch (e) { return []; }
    }
    function saveReqs(list) {
      try { localStorage.setItem('mrip_staff_requests', JSON.stringify(list)); } catch (e) { /* ignore */ }
    }
    function getApplicantsForAdmin() {
      try { var raw = localStorage.getItem('mrip_applicants'); return raw ? JSON.parse(raw) : []; } catch (e) { return []; }
    }

    function renderAdminDashboard() {
      var requests = getReqs();
      var pending = requests.filter(function (r) { return r.status === 'Pending Approval'; });
      var applicants = getApplicantsForAdmin();
      var pendingApplicants = applicants.filter(function (a) { return a.status === 'Pending Verification'; });

      document.getElementById('dashSubtext').textContent = pending.length
        ? 'You have ' + pending.length + ' access request' + (pending.length === 1 ? '' : 's') + ' waiting for review.'
        : 'No pending access requests right now.';

      var notifBadge = pending.length
        ? '<span class="status-badge status-pending" style="margin-inline-start:8px;">' + pending.length + ' new</span>'
        : '';

      var SUBJECT_LABELS = {
        Quran: "Qur'an", Hadith: 'Hadith', Tafsir: 'Tafsir', Fiqh: 'Fiqh', Tawhid: 'Tawhid',
        Tajweed: 'Tajweed', Seerah: 'Seerah', Grammar: 'Arabic Grammar', Morphology: 'Morphology', ArabicLanguage: 'Arabic Language'
      };
      var CLASS_LABELS = {
        Tadrij: 'Tadrīj', AwwalIdadi: "Awwal I'dādī", ThaniIdadi: "Thānī I'dādī", ThalithIdadi: "Thālith I'dādī",
        RabiIdadi: "Rābiʿ I'dādī", ThanawiAwwal: 'Thanawī Awwal', ThanawiThani: 'Thanawī Thānī', ThanawiThalith: 'Thanawī Thālith'
      };

      var reqRows = pending.length
        ? pending.map(function (r) {
            var assignment = '';
            if (r.classes && r.classes.length) assignment += '<div><strong>Classes:</strong> ' + r.classes.map(function (c) { return CLASS_LABELS[c] || c; }).join(', ') + '</div>';
            if (r.subjects && r.subjects.length) assignment += '<div><strong>Subjects:</strong> ' + r.subjects.map(function (s) { return SUBJECT_LABELS[s] || s; }).join(', ') + '</div>';
            if (!assignment) assignment = '—';
            return '<tr data-req-id="' + r.id + '">' +
              '<td>' + r.roleLabel + '</td>' +
              '<td>' + r.fullName + '</td>' +
              '<td>' + r.email + '</td>' +
              '<td style="font-size:0.8rem;">' + assignment + '</td>' +
              '<td>' + new Date(r.submittedAt).toLocaleDateString() + '</td>' +
              '<td style="white-space:nowrap;">' +
                '<button class="btn btn-gold" style="padding:6px 12px; font-size:0.78rem;" data-approve="' + r.id + '">Approve</button> ' +
                '<button class="btn btn-ghost" style="padding:6px 12px; font-size:0.78rem;" data-reject="' + r.id + '">Reject</button>' +
              '</td></tr>';
          }).join('')
        : '<tr><td colspan="6" style="text-align:center; color:var(--ink-soft);">No pending requests.</td></tr>';

      dashGrid.innerHTML =
        '<div class="dash-card"><h3>Pending Access Requests' + notifBadge + '</h3><div class="dash-stat">' + pending.length + '</div><div class="dash-stat-label">Awaiting your review</div></div>' +
        '<div class="dash-card"><h3>Pending Admission Payments</h3><div class="dash-stat">' + pendingApplicants.length + '</div><div class="dash-stat-label">Awaiting verification</div></div>' +
        '<div class="dash-card"><h3>Total Applicants</h3><div class="dash-stat">' + applicants.length + '</div><div class="dash-stat-label">All time</div></div>' +
        '<div class="dash-card dash-card-wide">' +
          '<h3>Staff Access Requests</h3>' +
          '<table class="dash-table" id="reqTable">' +
            '<tr><th>Role</th><th>Name</th><th>Email</th><th>Assignment</th><th>Submitted</th><th>Action</th></tr>' +
            reqRows +
          '</table>' +
        '</div>';

      dashGrid.querySelectorAll('[data-approve]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var id = btn.getAttribute('data-approve');
          var list = getReqs();
          var req = list.find(function (r) { return r.id === id; });
          if (req) {
            req.status = 'Approved';
            saveReqs(list);
            alert(req.fullName + ' has been approved as ' + req.roleLabel + '. (In a live system, their login credentials would now be issued by email.)');
            renderAdminDashboard();
          }
        });
      });
      dashGrid.querySelectorAll('[data-reject]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var id = btn.getAttribute('data-reject');
          var list = getReqs();
          var req = list.find(function (r) { return r.id === id; });
          if (req) {
            req.status = 'Rejected';
            saveReqs(list);
            renderAdminDashboard();
          }
        });
      });
    }
  }

  /* ===================================================================
     REGISTER PAGE (unified role-based registration hub)
  =================================================================== */
  var regRoleTabs = document.getElementById('regRoleTabs');
  if (regRoleTabs) {
    var STUDENTS_KEY = 'mrip_students'; // seeded demo matric numbers for testing student/parent flows
    var USERS_KEY = 'mrip_users'; // student + parent accounts
    var STAFF_REQUESTS_KEY = 'mrip_staff_requests';

    function getUsers() {
      try { var raw = localStorage.getItem(USERS_KEY); return raw ? JSON.parse(raw) : []; } catch (e) { return []; }
    }
    function saveUsers(list) {
      try { localStorage.setItem(USERS_KEY, JSON.stringify(list)); } catch (e) { /* ignore */ }
    }
    function getStaffRequests() {
      try { var raw = localStorage.getItem(STAFF_REQUESTS_KEY); return raw ? JSON.parse(raw) : []; } catch (e) { return []; }
    }
    function saveStaffRequests(list) {
      try { localStorage.setItem(STAFF_REQUESTS_KEY, JSON.stringify(list)); } catch (e) { /* ignore */ }
    }

    // Seed a couple of demo matric numbers on first load so the Student/Parent
    // flows are testable without first running the full Apply flow.
    (function seedDemoStudents() {
      var existing = localStorage.getItem(STUDENTS_KEY);
      if (existing) return;
      var demo = [
        { matric: 'MDU/26/IDD/0001', fullName: 'Demo Student One', classLabel: "Thānī I'dādī" },
        { matric: 'MDU/26/THN/0001', fullName: 'Demo Student Two', classLabel: 'Thanawī Awwal' }
      ];
      try { localStorage.setItem(STUDENTS_KEY, JSON.stringify(demo)); } catch (e) { /* ignore */ }
    })();
    function getSeedStudents() {
      try { var raw = localStorage.getItem(STUDENTS_KEY); return raw ? JSON.parse(raw) : []; } catch (e) { return []; }
    }

    var regTabs = regRoleTabs.querySelectorAll('.role-tab');
    var regBlocks = document.querySelectorAll('.reg-block');
    var staffTitle = document.getElementById('staffRegTitle');
    var STAFF_ROLE_LABELS = { teacher: 'Teacher', classteacher: 'Class Teacher', bursar: 'Bursar', admin: 'Administrator' };
    var currentRegRole = 'applicant';
    var ADMIN_KEY = 'mrip_admin';

    function adminExists() {
      try { return !!localStorage.getItem(ADMIN_KEY); } catch (e) { return false; }
    }

    // Only show the Administrator Setup tab when no admin account exists yet.
    var adminRegTab = document.getElementById('adminRegTab');
    if (adminRegTab) {
      adminRegTab.style.display = adminExists() ? 'none' : 'inline-flex';
    }

    function configureStaffTickLists(role) {
      var subjectsField = document.getElementById('subjectsTickGrid') ? document.getElementById('subjectsTickGrid').closest('.field-row') : null;
      var classesField = document.getElementById('classesTickGrid') ? document.getElementById('classesTickGrid').closest('.field-row') : null;
      var classesLegend = document.getElementById('classesLegend');
      var subjectsLegend = document.getElementById('subjectsLegend');
      if (!subjectsField || !classesField) return;

      if (role === 'bursar') {
        // Bursar manages finance only — no subjects or classes to assign.
        subjectsField.style.display = 'none';
        classesField.style.display = 'none';
        return;
      }

      subjectsField.style.display = '';
      classesField.style.display = '';

      var classInputs = document.querySelectorAll('#classesTickGrid input');
      if (role === 'classteacher') {
        // Only one active Class Teacher per class, so this is a single choice.
        classInputs.forEach(function (input) { input.type = 'radio'; });
        classesLegend.innerHTML = 'Class you will manage <small>(choose one)</small>';
        subjectsField.style.display = 'none'; // class teacher role is administrative, not subject-based
      } else {
        classInputs.forEach(function (input) { input.type = 'checkbox'; });
        classesLegend.innerHTML = 'Classes you teach <small>(tick all that apply)</small>';
        subjectsLegend.innerHTML = 'Subjects you teach <small>(tick all that apply)</small>';
      }
    }

    function showRegBlock(role) {
      if (role === 'admin' && adminExists()) {
        role = 'applicant'; // admin setup is no longer available; fall back safely
      }
      currentRegRole = role;
      document.getElementById('regSuccess').style.display = 'none';
      regTabs.forEach(function (t) { t.classList.toggle('is-active', t.getAttribute('data-role') === role); });

      var blockKey = ['teacher', 'classteacher', 'bursar'].indexOf(role) > -1 ? 'staff' : role;
      regBlocks.forEach(function (b) {
        b.style.display = b.getAttribute('data-block') === blockKey ? 'block' : 'none';
      });
      if (blockKey === 'staff') {
        staffTitle.textContent = 'Request ' + STAFF_ROLE_LABELS[role] + ' access';
        configureStaffTickLists(role);
      }
    }
    regTabs.forEach(function (tab) {
      tab.addEventListener('click', function () { showRegBlock(tab.getAttribute('data-role')); });
    });

    function showFieldError(input, msg) {
      var box = input.closest('.field') ? input.closest('.field').querySelector('.field-error') : null;
      if (msg) { input.classList.add('has-error'); if (box) box.textContent = msg; return false; }
      input.classList.remove('has-error'); if (box) box.textContent = '';
      return true;
    }

    function showRegSuccess(title, body) {
      regBlocks.forEach(function (b) { b.style.display = 'none'; });
      var s = document.getElementById('regSuccess');
      document.getElementById('regSuccessTitle').textContent = title;
      document.getElementById('regSuccessBody').textContent = body;
      s.style.display = 'block';
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // ---------- STUDENT ACTIVATION ----------
    var studentForm = document.getElementById('studentRegForm');
    if (studentForm) {
      studentForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var fd = new FormData(studentForm);
        var matric = (fd.get('matric') || '').trim().toUpperCase();
        var email = (fd.get('email') || '').trim();
        var password = fd.get('password') || '';
        var confirm = fd.get('confirmPassword') || '';

        var ok = true;
        ok = showFieldError(studentForm.querySelector('[name="matric"]'), matric ? '' : 'Matric number is required.') && ok;
        ok = showFieldError(studentForm.querySelector('[name="email"]'), /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? '' : 'Enter a valid email address.') && ok;
        ok = showFieldError(studentForm.querySelector('[name="password"]'), password.length >= 8 ? '' : 'At least 8 characters.') && ok;
        ok = showFieldError(studentForm.querySelector('[name="confirmPassword"]'), password === confirm ? '' : 'Passwords do not match.') && ok;
        if (!ok) return;

        var seed = getSeedStudents();
        var found = seed.find(function (s) { return s.matric.toUpperCase() === matric; });
        if (!found) {
          showFieldError(studentForm.querySelector('[name="matric"]'), 'We could not find that matric number. It may not have been issued yet.');
          return;
        }

        var users = getUsers();
        if (users.some(function (u) { return u.role === 'student' && u.matric === matric; })) {
          showFieldError(studentForm.querySelector('[name="matric"]'), 'An account already exists for this matric number. Try logging in.');
          return;
        }

        users.push({ role: 'student', matric: matric, email: email, passwordHash: simpleHash(password), fullName: found.fullName, classLabel: found.classLabel });
        saveUsers(users);
        showRegSuccess('Student account activated', 'You can now log in with your matric number and password.');
      });
    }

    // ---------- PARENT REGISTRATION ----------
    var parentForm = document.getElementById('parentRegForm');
    if (parentForm) {
      parentForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var fd = new FormData(parentForm);
        var fullName = (fd.get('fullName') || '').trim();
        var email = (fd.get('email') || '').trim();
        var phone = (fd.get('phone') || '').trim();
        var studentMatric = (fd.get('studentMatric') || '').trim().toUpperCase();
        var password = fd.get('password') || '';
        var confirm = fd.get('confirmPassword') || '';

        var ok = true;
        ok = showFieldError(parentForm.querySelector('[name="fullName"]'), fullName ? '' : 'Full name is required.') && ok;
        ok = showFieldError(parentForm.querySelector('[name="email"]'), /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? '' : 'Enter a valid email address.') && ok;
        ok = showFieldError(parentForm.querySelector('[name="phone"]'), phone ? '' : 'Phone number is required.') && ok;
        ok = showFieldError(parentForm.querySelector('[name="studentMatric"]'), studentMatric ? '' : "Child's matric number is required.") && ok;
        ok = showFieldError(parentForm.querySelector('[name="password"]'), password.length >= 8 ? '' : 'At least 8 characters.') && ok;
        ok = showFieldError(parentForm.querySelector('[name="confirmPassword"]'), password === confirm ? '' : 'Passwords do not match.') && ok;
        if (!ok) return;

        var seed = getSeedStudents();
        var childFound = seed.find(function (s) { return s.matric.toUpperCase() === studentMatric; });
        if (!childFound) {
          showFieldError(parentForm.querySelector('[name="studentMatric"]'), 'We could not find a student with that matric number.');
          return;
        }

        var users = getUsers();
        if (users.some(function (u) { return u.role === 'parent' && u.email.toLowerCase() === email.toLowerCase(); })) {
          showFieldError(parentForm.querySelector('[name="email"]'), 'An account with this email already exists. Try logging in.');
          return;
        }

        users.push({ role: 'parent', fullName: fullName, email: email, phone: phone, passwordHash: simpleHash(password), childMatric: studentMatric, childName: childFound.fullName });
        saveUsers(users);
        showRegSuccess('Parent account created', 'You can now log in with your email and password to follow ' + childFound.fullName + "'s progress.");
      });
    }

    // ---------- STAFF REQUEST ACCESS ----------
    var staffForm = document.getElementById('staffRegForm');
    if (staffForm) {
      staffForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var fd = new FormData(staffForm);
        var fullName = (fd.get('fullName') || '').trim();
        var email = (fd.get('email') || '').trim();
        var phone = (fd.get('phone') || '').trim();

        var ok = true;
        ok = showFieldError(staffForm.querySelector('[name="fullName"]'), fullName ? '' : 'Full name is required.') && ok;
        ok = showFieldError(staffForm.querySelector('[name="email"]'), /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? '' : 'Enter a valid email address.') && ok;
        ok = showFieldError(staffForm.querySelector('[name="phone"]'), phone ? '' : 'Phone number is required.') && ok;

        var selectedSubjects = Array.from(staffForm.querySelectorAll('input[name="subjects"]:checked')).map(function (i) { return i.value; });
        var selectedClasses = Array.from(staffForm.querySelectorAll('input[name="classes"]:checked')).map(function (i) { return i.value; });

        var subjectsError = document.getElementById('subjectsError');
        var classesError = document.getElementById('classesError');
        if (subjectsError) subjectsError.textContent = '';
        if (classesError) classesError.textContent = '';

        var subjectsVisible = document.getElementById('subjectsTickGrid') && document.getElementById('subjectsTickGrid').closest('.field-row').style.display !== 'none';
        var classesVisible = document.getElementById('classesTickGrid') && document.getElementById('classesTickGrid').closest('.field-row').style.display !== 'none';

        if (subjectsVisible && selectedSubjects.length === 0) {
          if (subjectsError) subjectsError.textContent = 'Tick at least one subject.';
          ok = false;
        }
        if (classesVisible && selectedClasses.length === 0) {
          if (classesError) classesError.textContent = currentRegRole === 'classteacher' ? 'Choose the class you will manage.' : 'Tick at least one class.';
          ok = false;
        }
        if (!ok) return;

        var requests = getStaffRequests();
        requests.push({
          id: 'req_' + Date.now(),
          role: currentRegRole,
          roleLabel: STAFF_ROLE_LABELS[currentRegRole],
          fullName: fullName, email: email, phone: phone,
          employeeId: fd.get('employeeId') || '',
          subjects: selectedSubjects,
          classes: selectedClasses,
          note: fd.get('note') || '',
          status: 'Pending Approval',
          submittedAt: new Date().toISOString()
        });
        saveStaffRequests(requests);
        showRegSuccess('Request submitted', 'Your request for ' + STAFF_ROLE_LABELS[currentRegRole] + ' access has been sent to the Administrator for approval.');
      });
    }

    // ---------- ADMINISTRATOR ONE-TIME SETUP ----------
    var adminSetupForm = document.getElementById('adminSetupForm');
    if (adminSetupForm) {
      adminSetupForm.addEventListener('submit', function (e) {
        e.preventDefault();

        if (adminExists()) {
          showRegSuccess('Administrator already exists', 'An Administrator account has already been set up for this school. Please log in instead.');
          return;
        }

        var fd = new FormData(adminSetupForm);
        var fullName = (fd.get('fullName') || '').trim();
        var email = (fd.get('email') || '').trim();
        var phone = (fd.get('phone') || '').trim();
        var password = fd.get('password') || '';
        var confirm = fd.get('confirmPassword') || '';

        var ok = true;
        ok = showFieldError(adminSetupForm.querySelector('[name="fullName"]'), fullName ? '' : 'Full name is required.') && ok;
        ok = showFieldError(adminSetupForm.querySelector('[name="email"]'), /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? '' : 'Enter a valid email address.') && ok;
        ok = showFieldError(adminSetupForm.querySelector('[name="phone"]'), phone ? '' : 'Phone number is required.') && ok;
        ok = showFieldError(adminSetupForm.querySelector('[name="password"]'), password.length >= 8 ? '' : 'At least 8 characters.') && ok;
        ok = showFieldError(adminSetupForm.querySelector('[name="confirmPassword"]'), password === confirm ? '' : 'Passwords do not match.') && ok;
        if (!ok) return;

        var adminRecord = { fullName: fullName, email: email, phone: phone, passwordHash: simpleHash(password), createdAt: new Date().toISOString() };
        try { localStorage.setItem(ADMIN_KEY, JSON.stringify(adminRecord)); } catch (err) { /* ignore */ }

        showRegSuccess('Administrator account created', 'You can now log in as Administrator. This setup option will no longer appear for future visitors.');
      });
    }

    showRegBlock('applicant');
    var regParams = new URLSearchParams(window.location.search);
    var regRequestedRole = regParams.get('role');
    if (regRequestedRole) showRegBlock(regRequestedRole);
  }

})();
