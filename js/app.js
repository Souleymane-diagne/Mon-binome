/**
 * ETUD'IA — Contrôleur Principal SaaS & Interface Utilisateur
 * Slogan : « Étudie mieux. Organise-toi. Réussis plus loin. »
 */

class AppController {
  constructor() {
    this.currentTab = 'home'; // home | ai | schedule | tasks | revisions | spirituality | notifications | profile | settings | admin
    this.scheduleSubTab = 'today'; // today | week | month
    this.selectedWeekDay = new Date().getDay();
    this.calendarYear = new Date().getFullYear();
    this.calendarMonth = new Date().getMonth();
    this.calendarSelectedDate = new Date().toISOString().split('T')[0];

    this.taskFilter = 'all'; // all | pending | in_progress | done
    this.taskSearchQuery = '';
    this.taskSortBy = 'date';

    this.notifFilter = 'all';
    this.currentAttachment = null;
    this.activeThreadId = null;
  }

  init() {
    this.applyTheme();
    this.ensureInitialAIThread();
    this.bindEvents();
    this.checkAuthUI();
    this.updateNotificationBadges();
    this.renderCurrentTab();
    this.initPrayerTimes();
    this.fetchAnnouncements();

    // Actualisation périodique toutes les 30s (compte à rebours prière & cours)
    setInterval(() => {
      if (this.currentTab === 'home') this.renderHomeUpcoming();
      else if (this.currentTab === 'spirituality') this.renderSpirituality();
    }, 30000);

    if (window.lucide) window.lucide.createIcons();
  }

  /* ---------------- HELPER ÉCHAPPEMENT HTML SÉCURISÉ ---------------- */
  escapeHTML(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ---------------- THÈME & NAVIGATION ---------------- */
  applyTheme() {
    const settings = window.appStorage.getSettings();
    if (settings.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }

  toggleTheme() {
    const settings = window.appStorage.getSettings();
    settings.theme = settings.theme === 'dark' ? 'light' : 'dark';
    window.appStorage.saveSettings(settings);
    this.applyTheme();
    this.renderCurrentTab();
    if (window.lucide) window.lucide.createIcons();
  }

  async initPrayerTimes() {
    const settings = window.appStorage.getSettings();
    if (settings.prayerAutoMode) {
      await window.prayerService.fetchPrayerTimes(
        settings.prayerCity || 'Dakar',
        settings.prayerCountry || 'Senegal',
        settings.prayerMethod || 3
      );
      if (this.currentTab === 'home') this.renderHomeUpcoming();
      else if (this.currentTab === 'spirituality') this.renderSpirituality();
    }
  }

  showLandingView() {
    const landing = document.getElementById('landing-showcase-view');
    const workspace = document.getElementById('app-workspace-view');
    if (landing && workspace) {
      landing.classList.remove('hidden');
      workspace.classList.add('hidden');
    }
    this.toggleMobileSidebar(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  openWorkspaceTab(tabId = 'home') {
    const landing = document.getElementById('landing-showcase-view');
    const workspace = document.getElementById('app-workspace-view');
    if (landing && workspace) {
      landing.classList.add('hidden');
      workspace.classList.remove('hidden');
    }
    // Masquer la bannière flottante PWA dans le Workspace (déjà intégrée dans la sidebar)
    document.getElementById('pwa-floating-bar')?.classList.add('hidden');
    this.switchTab(tabId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  toggleMobileSidebar(open) {
    const sidebar = document.getElementById('etudia-sidebar');
    const backdrop = document.getElementById('mobile-sidebar-backdrop');
    if (!sidebar || !backdrop) return;
    if (open) {
      sidebar.classList.remove('-translate-x-full');
      backdrop.classList.remove('hidden');
    } else {
      sidebar.classList.add('-translate-x-full');
      backdrop.classList.add('hidden');
    }
  }

  toggleProfileDropdown(forceState = null) {
    const menu = document.getElementById('workspace-profile-menu');
    if (!menu) return;
    if (forceState === false) menu.classList.add('hidden');
    else if (forceState === true) menu.classList.remove('hidden');
    else menu.classList.toggle('hidden');
  }

  switchTab(tabId) {
    this.currentTab = tabId;
    this.toggleMobileSidebar(false);

    // Mise à jour des boutons sidebar & mobile nav
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      const active = btn.dataset.tab === tabId;
      if (btn.classList.contains('sidebar-nav-btn')) {
        btn.classList.toggle('active', active);
      } else {
        btn.classList.toggle('text-[#6929E8]', active);
        btn.classList.toggle('font-bold', active);
        btn.classList.toggle('text-slate-500', !active);
      }
    });

    document.querySelectorAll('.app-page').forEach((page) => page.classList.add('hidden'));
    const targetPage = document.getElementById(`page-${tabId}`);
    if (targetPage) targetPage.classList.remove('hidden');

    this.renderCurrentTab();
  }

  renderCurrentTab() {
    switch (this.currentTab) {
      case 'home': this.renderHome(); break;
      case 'ai': this.renderAI(); break;
      case 'schedule': this.renderSchedule(); break;
      case 'tasks': this.renderTasks(); break;
      case 'revisions': this.renderRevisions(); break;
      case 'spirituality': this.renderSpirituality(); break;
      case 'notifications': this.renderNotifications(); break;
      case 'profile': this.renderProfile(); break;
      case 'settings': this.renderSettings(); break;
      case 'admin': this.renderAdmin(); break;
      default: this.renderHome();
    }
    this.updateNotificationBadges();
    if (window.lucide) window.lucide.createIcons();
  }

  /* ---------------- RECHERCHE GLOBALE TOPBAR ---------------- */
  handleGlobalSearch(query) {
    const box = document.getElementById('workspace-search-results');
    if (!box) return;
    const q = (query || '').trim().toLowerCase();
    if (!q) {
      box.classList.add('hidden');
      box.innerHTML = '';
      return;
    }

    const results = [];
    const navItems = [
      { label: 'Accueil & Tableau de bord', tab: 'home', tag: 'Page' },
      { label: 'Binôme IA — Assistant éducatif', tab: 'ai', tag: 'IA' },
      { label: 'Planning & Calendrier', tab: 'schedule', tag: 'Page' },
      { label: 'Mes Devoirs & Projets', tab: 'tasks', tag: 'Page' },
      { label: 'Révisions & Quiz', tab: 'revisions', tag: 'Page' },
      { label: 'Spiritualité & Prières', tab: 'spirituality', tag: 'Page' },
      { label: 'Centre de Notifications', tab: 'notifications', tag: 'Page' },
      { label: 'Mon Profil Étudiant', tab: 'profile', tag: 'Page' },
      { label: 'Paramètres', tab: 'settings', tag: 'Page' }
    ];

    navItems.forEach((n) => {
      if (n.label.toLowerCase().includes(q)) results.push(n);
    });

    window.courseManager.getAll().forEach((c) => {
      if (c.subject.toLowerCase().includes(q) || (c.room || '').toLowerCase().includes(q)) {
        results.push({ label: `${c.subject} (${c.startTime})`, tab: 'schedule', tag: 'Cours' });
      }
    });

    window.taskManager.getAll().forEach((t) => {
      if (t.title.toLowerCase().includes(q) || (t.subject || '').toLowerCase().includes(q)) {
        results.push({ label: t.title, tab: 'tasks', tag: 'Devoir' });
      }
    });

    window.appStorage.getRevisions().forEach((r) => {
      if (r.subject.toLowerCase().includes(q) || r.chapter.toLowerCase().includes(q)) {
        results.push({ label: `${r.subject} — ${r.chapter}`, tab: 'revisions', tag: 'Fiche' });
      }
    });

    if (results.length === 0) {
      box.innerHTML = `<div class="p-3 text-xs text-slate-400 text-center">Aucun résultat pour « ${this.escapeHTML(query)} »</div>`;
    } else {
      box.innerHTML = results.slice(0, 8).map((r) => `
        <button onclick="window.appController.switchTab('${r.tab}'); document.getElementById('workspace-search-results').classList.add('hidden');" class="w-full px-3 py-2 rounded-xl hover:bg-[#EDE7FF]/70 dark:hover:bg-white/5 flex items-center justify-between text-xs text-left">
          <span class="font-semibold text-[#111536] dark:text-white truncate">${this.escapeHTML(r.label)}</span>
          <span class="px-2 py-0.5 rounded-md bg-[#EDE7FF] text-[#6929E8] font-bold text-[10px] ml-2">${r.tag}</span>
        </button>
      `).join('');
    }
    box.classList.remove('hidden');
  }

  /* ---------------- 1. PAGE ACCUEIL — DASHBOARD ---------------- */
  renderHome() {
    const settings = window.appStorage.getSettings();
    const authUser = window.authManager ? window.authManager.getUser() : null;
    const rawName = (authUser && authUser.name) ? authUser.name : (settings.userName || 'Étudiant');
    const firstName = rawName.split(' ')[0];

    const greetingEl = document.getElementById('home-greeting');
    if (greetingEl) {
      const hours = new Date().getHours();
      const timeGreet = hours < 12 ? 'Bonjour' : (hours < 18 ? 'Bon après-midi' : 'Bonsoir');
      greetingEl.innerHTML = `${timeGreet} <span class="text-[#6929E8] dark:text-[#A78BFA]">${this.escapeHTML(firstName)}</span> 👋`;
    }

    const dateEl = document.getElementById('home-date');
    if (dateEl) {
      dateEl.textContent = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    }

    this.renderHomeStats();
    this.renderHomeUpcoming();
    this.renderHomeTasks();
    this.renderHomeProgress();
    this.renderHomeRecentNotifications();
  }

  renderHomeStats() {
    const el = document.getElementById('home-stats-grid');
    if (!el) return;
    const coursesToday = window.courseManager.getTodayCourses().length;
    const pendingTasks = window.taskManager.getPendingTasks().length;
    const stats = window.taskManager.getStatsSummary();

    el.innerHTML = `
      <div class="glass-card p-4 flex items-center gap-3.5">
        <div class="w-11 h-11 rounded-2xl bg-[#EDE7FF] text-[#6929E8] flex items-center justify-center flex-shrink-0">
          <i data-lucide="book-open" class="w-5 h-5"></i>
        </div>
        <div>
          <div class="font-heading text-2xl font-black text-[#111536] dark:text-white leading-none">${String(coursesToday).padStart(2, '0')}</div>
          <div class="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">Cours aujourd'hui</div>
        </div>
      </div>

      <div class="glass-card p-4 flex items-center gap-3.5">
        <div class="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-[#18B981] flex items-center justify-center flex-shrink-0">
          <i data-lucide="check-circle-2" class="w-5 h-5"></i>
        </div>
        <div>
          <div class="font-heading text-2xl font-black text-[#111536] dark:text-white leading-none">${String(pendingTasks).padStart(2, '0')}</div>
          <div class="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">Tâches restantes</div>
        </div>
      </div>

      <div class="glass-card p-4 flex items-center gap-3.5">
        <div class="w-11 h-11 rounded-2xl bg-sky-50 dark:bg-sky-950/40 text-sky-600 flex items-center justify-center flex-shrink-0">
          <i data-lucide="bar-chart-3" class="w-5 h-5"></i>
        </div>
        <div class="flex-1 min-w-0">
          <div class="font-heading text-2xl font-black text-[#111536] dark:text-white leading-none">${stats.completionRate}%</div>
          <div class="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">Progression globale</div>
          <div class="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full mt-1.5 overflow-hidden">
            <div class="h-full bg-[#6929E8] rounded-full" style="width:${stats.completionRate}%"></div>
          </div>
        </div>
      </div>

      <div class="glass-card p-4 flex items-center gap-3.5">
        <div class="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-500 flex items-center justify-center flex-shrink-0">
          <i data-lucide="flame" class="w-5 h-5"></i>
        </div>
        <div>
          <div class="font-heading text-2xl font-black text-[#111536] dark:text-white leading-none">${stats.streak}j</div>
          <div class="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">Série de réussite 🔥</div>
        </div>
      </div>
    `;
  }

  renderHomeUpcoming() {
    // Mini calendrier sur Accueil
    const miniCalEl = document.getElementById('home-mini-calendar');
    if (miniCalEl) {
      const now = new Date();
      const monthLabel = now.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
      const todayNum = now.getDate();
      const startOfWeek = new Date(now);
      const dayOfWeek = (now.getDay() + 6) % 7; // Lundi = 0
      startOfWeek.setDate(now.getDate() - dayOfWeek);

      const daysShort = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
      const weekCells = daysShort.map((dName, i) => {
        const d = new Date(startOfWeek);
        d.setDate(startOfWeek.getDate() + i);
        const isToday = d.getDate() === todayNum;
        return `
          <div onclick="window.appController.switchTab('schedule')" class="cursor-pointer flex flex-col items-center py-1.5 rounded-xl transition ${isToday ? 'bg-[#6929E8] text-white font-bold shadow' : 'hover:bg-[#EDE7FF]/60 dark:hover:bg-white/5'}">
            <span class="text-[10px] opacity-75">${dName}</span>
            <span class="text-xs font-bold mt-0.5">${d.getDate()}</span>
          </div>
        `;
      }).join('');

      miniCalEl.innerHTML = `
        <div class="text-xs font-bold text-center text-[#111536] dark:text-white capitalize mb-2">${monthLabel}</div>
        <div class="grid grid-cols-7 gap-1">${weekCells}</div>
      `;
    }

    // Cours du jour / prochain cours
    const courseCard = document.getElementById('home-next-course-card');
    if (courseCard) {
      const todayCourses = window.courseManager.getTodayCourses();
      const nextCourseInfo = window.courseManager.getNextCourse();
      if (todayCourses.length > 0) {
        courseCard.innerHTML = todayCourses.slice(0, 3).map((c) => `
          <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F6F7FB] dark:bg-[#1B204A] text-xs">
            <div class="flex items-center gap-2 min-w-0">
              <span class="w-2 h-2 rounded-full flex-shrink-0" style="background:${c.color || '#6929E8'}"></span>
              <span class="font-bold text-slate-500 dark:text-slate-300 whitespace-nowrap">${c.startTime} - ${c.endTime}</span>
              <span class="font-bold text-[#111536] dark:text-white truncate">${this.escapeHTML(c.subject)}</span>
            </div>
            <span class="text-[10px] text-slate-400 whitespace-nowrap">${this.escapeHTML(c.room || '')}</span>
          </div>
        `).join('');
      } else if (nextCourseInfo) {
        courseCard.innerHTML = `
          <div class="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#1B204A] text-xs flex items-center justify-between">
            <div>
              <div class="font-bold text-[#111536] dark:text-white">${this.escapeHTML(nextCourseInfo.course.subject)}</div>
              <div class="text-slate-500 mt-0.5">${nextCourseInfo.label}</div>
            </div>
            <span class="px-2.5 py-1 rounded-full bg-[#EDE7FF] text-[#6929E8] font-bold text-[10px]">Prochain</span>
          </div>
        `;
      } else {
        courseCard.innerHTML = `<div class="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#1B204A] text-xs text-slate-500 text-center">Aucun cours prévu aujourd'hui.</div>`;
      }
    }

    // Carte Horaires de Prière sur Dashboard (#111536)
    const prayers = window.appStorage.getPrayers();
    const nextPrayer = window.prayerService.getNextPrayer(prayers);
    const prayerCard = document.getElementById('home-next-prayer-card');
    const settings = window.appStorage.getSettings();
    const stats = window.appStorage.getStats();

    if (prayerCard) {
      const prayerNames = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
      const cols = prayerNames.map((p) => {
        const isCurrent = nextPrayer.name === p;
        const isDone = stats.prayersToday && stats.prayersToday[p];
        return `
          <button onclick="window.appController.togglePrayerDone('${p}')" class="p-2.5 rounded-2xl text-center transition border ${isCurrent ? 'bg-[#6929E8]/35 border-[#8955F5] text-amber-300' : (isDone ? 'bg-[#18B981]/20 border-[#18B981]/40 text-emerald-300' : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10')}">
            <div class="text-[11px] font-bold">${p}</div>
            <div class="text-xs font-black mt-0.5">${prayers[p] || '--:--'}</div>
            <div class="text-[10px] mt-1">${isDone ? '✓ Accompli' : (isCurrent ? 'Prochaine' : '—')}</div>
          </button>
        `;
      }).join('');

      prayerCard.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <div class="w-11 h-11 rounded-2xl bg-[#6929E8] text-white flex items-center justify-center">
              <i data-lucide="compass" class="w-5 h-5"></i>
            </div>
            <div>
              <div class="font-heading font-bold text-base">Horaires de Prière</div>
              <div class="text-xs text-slate-300">${this.escapeHTML(settings.prayerCity || 'Dakar')} • Calcul en direct</div>
            </div>
          </div>
          <div class="flex items-center gap-3">
            <div class="text-right">
              <div class="text-[11px] text-slate-300">Prochaine prière :</div>
              <div class="font-heading font-black text-lg text-amber-300">${nextPrayer.name} à ${nextPrayer.time} <span class="text-xs text-emerald-300 font-semibold">(${nextPrayer.remainingStr})</span></div>
            </div>
            <button onclick="window.appController.switchTab('spirituality')" class="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-[#6929E8] text-xs font-bold transition whitespace-nowrap">Voir plus →</button>
          </div>
        </div>
        <div class="grid grid-cols-5 gap-2">${cols}</div>
      `;
    }
  }

  togglePrayerDone(prayerName) {
    window.prayerService.togglePrayerDone(prayerName);
    if (this.currentTab === 'home') {
      this.renderHomeUpcoming();
      this.renderHomeStats();
    } else if (this.currentTab === 'spirituality') {
      this.renderSpirituality();
    }
    if (window.lucide) window.lucide.createIcons();
  }

  renderHomeTasks() {
    const listEl = document.getElementById('home-tasks-list');
    if (!listEl) return;

    const allTasks = window.taskManager.getAll();
    const pending = allTasks.filter((t) => !t.done).slice(0, 4);

    if (pending.length === 0) {
      listEl.innerHTML = `
        <div class="p-6 text-center rounded-2xl bg-[#F6F7FB] dark:bg-[#1B204A] text-xs text-slate-500">
          🎉 Tous tes devoirs sont terminés ! Tu peux réviser ou te reposer.
        </div>
      `;
      return;
    }

    const todayStr = new Date().toISOString().split('T')[0];
    listEl.innerHTML = pending.map((t) => {
      const isUrgent = t.priority === 'high' || t.date <= todayStr;
      const badgeClass = isUrgent
        ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400'
        : (t.status === 'in_progress' ? 'bg-[#EDE7FF] text-[#6929E8]' : 'bg-emerald-50 dark:bg-emerald-950/40 text-[#18B981]');
      const badgeLabel = t.date === todayStr ? 'Aujourd\'hui' : (t.date < todayStr ? 'Urgent' : t.date);

      return `
        <div class="p-3 rounded-2xl bg-[#F6F7FB] dark:bg-[#1B204A] flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <button onclick="window.appController.checkTask('${t.id}')" class="w-6 h-6 rounded-full border-2 border-[#6929E8] hover:bg-[#6929E8] hover:text-white flex items-center justify-center text-[11px] flex-shrink-0 transition" title="Marquer comme terminé">✓</button>
            <div class="min-w-0">
              <div class="font-bold text-xs sm:text-sm text-[#111536] dark:text-white truncate">${this.escapeHTML(t.title)}</div>
              <div class="text-[11px] text-slate-500 truncate">${this.escapeHTML(t.subject || t.category)} • ${t.time || '18:00'}</div>
            </div>
          </div>
          <span class="px-2.5 py-1 rounded-full text-[10px] font-bold whitespace-nowrap ${badgeClass}">${badgeLabel}</span>
        </div>
      `;
    }).join('');
  }

  renderHomeProgress() {
    const el = document.getElementById('home-progress-widget');
    if (!el) return;
    const stats = window.taskManager.getStatsSummary();
    const revisions = window.appStorage.getRevisions();
    const masteredCount = revisions.filter((r) => r.mastered || r.progress >= 100).length;

    const bars = [
      { day: 'L', pct: 65 },
      { day: 'M', pct: 80 },
      { day: 'M', pct: 55 },
      { day: 'J', pct: 90 },
      { day: 'V', pct: stats.completionRate || 75 },
      { day: 'S', pct: 45 },
      { day: 'D', pct: 70 }
    ];

    el.innerHTML = `
      <div class="flex items-end justify-between gap-2 h-24 px-2 pt-2">
        ${bars.map((b) => `
          <div class="flex-1 flex flex-col items-center gap-1 h-full justify-end">
            <div class="w-full max-w-[24px] rounded-t-lg bg-gradient-to-t from-[#6929E8] to-[#8955F5] transition-all" style="height:${Math.max(15, b.pct)}%"></div>
            <span class="text-[10px] font-bold text-slate-400">${b.day}</span>
          </div>
        `).join('')}
      </div>
      <div class="grid grid-cols-2 gap-2 pt-1 text-xs">
        <div class="p-2.5 rounded-xl bg-[#EDE7FF]/60 dark:bg-[#1B204A]">
          <div class="font-black text-[#6929E8] dark:text-[#C4B5FD]">${stats.allDone}/${stats.allTotal}</div>
          <div class="text-[11px] text-slate-500 dark:text-slate-400">Devoirs validés</div>
        </div>
        <div class="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30">
          <div class="font-black text-[#18B981]">${masteredCount}/${revisions.length}</div>
          <div class="text-[11px] text-slate-500 dark:text-slate-400">Fiches maîtrisées</div>
        </div>
      </div>
    `;
  }

  renderHomeRecentNotifications() {
    const el = document.getElementById('home-recent-notifications');
    if (!el) return;
    const list = window.appStorage.getNotifications().slice(0, 3);
    if (list.length === 0) {
      el.innerHTML = `<div class="col-span-3 text-xs text-slate-400 text-center py-3">Aucune notification récente.</div>`;
      return;
    }
    el.innerHTML = list.map((n) => `
      <div onclick="window.appController.switchTab('notifications')" class="cursor-pointer p-3 rounded-2xl bg-[#F6F7FB] dark:bg-[#1B204A] border border-transparent hover:border-[#DDD6FE] transition space-y-1">
        <div class="flex items-center justify-between text-[10px] font-bold text-[#6929E8] dark:text-[#C4B5FD] uppercase">
          <span>${this.escapeHTML(n.type || 'info')}</span>
          <span>${new Date(n.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span>
        </div>
        <div class="font-bold text-xs text-[#111536] dark:text-white truncate">${this.escapeHTML(n.title)}</div>
        <div class="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">${this.escapeHTML(n.body)}</div>
      </div>
    `).join('');
  }

  /* ---------------- 2. PAGE BINÔME IA (MULTI-CONVERSATIONS) ---------------- */
  ensureInitialAIThread() {
    let threads = window.appStorage.getAIThreads();
    const legacyMsgs = window.appStorage.getAIChatHistory();
    if (threads.length === 0) {
      const initialThread = {
        id: 'th_' + Date.now(),
        title: legacyMsgs.length > 0 ? (legacyMsgs[0].content || 'Discussion').slice(0, 32) : 'Nouvelle discussion',
        updatedAt: new Date().toISOString(),
        messages: legacyMsgs
      };
      threads = [initialThread];
      window.appStorage.saveAIThreads(threads);
    }
    if (!this.activeThreadId || !threads.some((t) => t.id === this.activeThreadId)) {
      this.activeThreadId = threads[0].id;
    }
  }

  getActiveThread() {
    this.ensureInitialAIThread();
    const threads = window.appStorage.getAIThreads();
    return threads.find((t) => t.id === this.activeThreadId) || threads[0];
  }

  saveActiveThreadMessages(messages) {
    const threads = window.appStorage.getAIThreads();
    const idx = threads.findIndex((t) => t.id === this.activeThreadId);
    const firstUserMsg = messages.find((m) => m.role === 'user');
    const title = firstUserMsg ? firstUserMsg.content.slice(0, 34) : 'Nouvelle discussion';
    if (idx >= 0) {
      threads[idx].messages = messages.slice(-50);
      threads[idx].title = title;
      threads[idx].updatedAt = new Date().toISOString();
    }
    window.appStorage.saveAIThreads(threads);
    window.appStorage.saveAIChatHistory(messages);
  }

  createNewAIThread() {
    const threads = window.appStorage.getAIThreads();
    const newThread = {
      id: 'th_' + Date.now(),
      title: 'Nouvelle discussion',
      updatedAt: new Date().toISOString(),
      messages: []
    };
    threads.unshift(newThread);
    window.appStorage.saveAIThreads(threads);
    this.activeThreadId = newThread.id;
    window.appStorage.saveAIChatHistory([]);
    this.renderAI();
  }

  selectAIThread(threadId) {
    this.activeThreadId = threadId;
    const thread = this.getActiveThread();
    window.appStorage.saveAIChatHistory(thread ? thread.messages : []);
    this.renderAI();
  }

  deleteAIThread(threadId, event) {
    if (event) event.stopPropagation();
    let threads = window.appStorage.getAIThreads().filter((t) => t.id !== threadId);
    if (threads.length === 0) {
      threads = [{ id: 'th_' + Date.now(), title: 'Nouvelle discussion', updatedAt: new Date().toISOString(), messages: [] }];
    }
    window.appStorage.saveAIThreads(threads);
    if (this.activeThreadId === threadId) {
      this.activeThreadId = threads[0].id;
      window.appStorage.saveAIChatHistory(threads[0].messages || []);
    }
    this.renderAI();
  }

  renderAI() {
    this.ensureInitialAIThread();
    const threads = window.appStorage.getAIThreads();
    const thread = this.getActiveThread();
    const history = thread ? (thread.messages || []) : [];

    // Liste des conversations à gauche
    const threadsEl = document.getElementById('ai-threads-list');
    if (threadsEl) {
      threadsEl.innerHTML = threads.map((t) => {
        const isActive = t.id === this.activeThreadId;
        return `
          <div onclick="window.appController.selectAIThread('${t.id}')" class="cursor-pointer group px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-xs transition ${isActive ? 'bg-[#EDE7FF] dark:bg-[#6929E8]/30 text-[#6929E8] dark:text-white font-bold' : 'hover:bg-[#F6F7FB] dark:hover:bg-white/5 text-slate-600 dark:text-slate-300'}">
            <span class="truncate flex-1">${this.escapeHTML(t.title || 'Discussion')}</span>
            <button onclick="window.appController.deleteAIThread('${t.id}', event)" class="opacity-60 hover:opacity-100 text-rose-500 p-0.5" title="Supprimer">✕</button>
          </div>
        `;
      }).join('');
    }

    const container = document.getElementById('ai-messages-container');
    if (!container) return;

    if (history.length === 0) {
      container.innerHTML = `
        <div class="p-6 sm:p-8 text-center my-auto max-w-lg mx-auto space-y-3">
          <div class="w-16 h-16 rounded-2xl bg-[#EDE7FF] text-[#6929E8] flex items-center justify-center mx-auto">
            <i data-lucide="bot" class="w-8 h-8"></i>
          </div>
          <h3 class="font-heading font-black text-xl text-[#111536] dark:text-white">Binôme IA est prêt à t'aider</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Discute naturellement, pose tes questions de cours, demande des fiches ou joins un fichier PDF grâce au trombone.
          </p>
        </div>
      `;
    } else {
      container.innerHTML = history.map((msg, idx) => {
        const isUser = msg.role === 'user';
        return `
          <div class="flex gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}">
            ${!isUser ? `<div class="w-8 h-8 rounded-xl bg-[#EDE7FF] text-[#6929E8] flex items-center justify-center flex-shrink-0 mt-1"><i data-lucide="bot" class="w-4 h-4"></i></div>` : ''}
            <div class="max-w-[85%] rounded-2xl p-3.5 ${isUser ? 'bg-[#6929E8] text-white font-medium rounded-br-sm shadow-md' : 'bg-[#F6F7FB] dark:bg-[#1B204A] text-[#111536] dark:text-slate-100 rounded-bl-sm border border-slate-200/80 dark:border-slate-700'}">
              ${msg.attachmentName ? `<div class="text-xs bg-black/10 dark:bg-black/30 px-2.5 py-1 rounded-lg mb-2 font-mono flex items-center gap-1.5">📎 ${this.escapeHTML(msg.attachmentName)}</div>` : ''}
              <div class="text-sm whitespace-pre-wrap leading-relaxed">${this.formatMarkdown(msg.content)}</div>
              ${msg.action ? this.renderActionCard(msg.action, idx) : ''}
              ${!isUser ? `
                <div class="mt-2.5 pt-2 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-end">
                  <button onclick="window.aiAssistant.speak(decodeURIComponent('${encodeURIComponent(msg.content)}'))" class="text-xs text-slate-500 hover:text-[#6929E8] dark:text-slate-400 flex items-center gap-1 font-bold touch-btn">
                    <i data-lucide="volume-2" class="w-3.5 h-3.5 text-[#6929E8]"></i> Écouter
                  </button>
                </div>
              ` : ''}
            </div>
            ${isUser ? `<div class="w-8 h-8 rounded-xl bg-[#111536] text-white flex items-center justify-center text-xs font-bold flex-shrink-0 mt-1"><i data-lucide="user" class="w-4 h-4"></i></div>` : ''}
          </div>
        `;
      }).join('');
    }

    container.scrollTop = container.scrollHeight;
    if (window.lucide) window.lucide.createIcons();
  }

  renderActionCard(action, idx) {
    if (action.type === 'ADD_COURSE') {
      const c = action.data;
      const days = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
      return `
        <div class="mt-3 p-3 rounded-xl bg-[#EDE7FF]/70 dark:bg-[#6929E8]/20 border border-[#DDD6FE] dark:border-[#6929E8]/40 text-xs">
          <div class="font-extrabold text-[#6929E8] dark:text-[#C4B5FD] mb-1">📅 Proposition d'ajout au planning</div>
          <div>Matière : <b>${this.escapeHTML(c.subject)}</b></div>
          <div class="opacity-80">Horaire : ${days[c.day]} de ${c.startTime} à ${c.endTime}</div>
          <button onclick="window.appController.executeAction(${idx})" class="mt-2 btn-etudia-primary w-full py-2 text-xs">Confirmer et ajouter au planning</button>
        </div>
      `;
    }
    if (action.type === 'ADD_TASK') {
      const t = action.data;
      return `
        <div class="mt-3 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-700 text-xs">
          <div class="font-extrabold text-[#18B981] mb-1">✅ Proposition d'ajout de devoir</div>
          <div>Tâche : <b>${this.escapeHTML(t.title)}</b></div>
          <div class="opacity-80">Horaire : ${t.time} (${t.category})</div>
          <button onclick="window.appController.executeAction(${idx})" class="mt-2 btn-golden-cta w-full py-2 text-xs">Confirmer et ajouter aux devoirs</button>
        </div>
      `;
    }
    return '';
  }

  executeAction(msgIdx) {
    const thread = this.getActiveThread();
    const history = thread.messages || [];
    const msg = history[msgIdx];
    if (!msg || !msg.action) return;

    if (msg.action.type === 'ADD_COURSE') {
      window.courseManager.addCourse(msg.action.data);
      window.notificationManager.sendNotification({
        title: 'Cours ajouté au Planning 📚',
        body: `${msg.action.data.subject} a été enregistré.`,
        sound: 'success',
        type: 'course'
      });
    } else if (msg.action.type === 'ADD_TASK') {
      window.taskManager.addTask(msg.action.data);
      window.notificationManager.sendNotification({
        title: 'Devoir créé ✅',
        body: `« ${msg.action.data.title} » a été ajouté à vos devoirs.`,
        sound: 'success',
        type: 'task'
      });
    }

    delete msg.action;
    this.saveActiveThreadMessages(history);
    this.renderAI();
  }

  formatMarkdown(text) {
    if (!text) return '';
    const codeBlocks = [];
    const inlineCodes = [];

    let safeText = text.replace(/```([a-zA-Z0-9_-]*)\r?\n?([\s\S]*?)```/g, (match, lang, code) => {
      const language = lang || 'code';
      const cleanCode = code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const blockHtml = `
        <div class="my-3 rounded-2xl overflow-hidden border border-slate-700 bg-[#111536] text-xs shadow-lg">
          <div class="px-3.5 py-1.5 bg-[#0B0E24] border-b border-white/10 flex items-center justify-between text-slate-400 font-mono text-[11px]">
            <span class="font-bold uppercase tracking-wider text-[#A78BFA]">${language}</span>
            <button type="button" onclick="navigator.clipboard.writeText(this.closest('.overflow-hidden').querySelector('code').innerText); this.textContent='Copié !'; setTimeout(() => this.textContent='Copier', 2000)" class="text-xs text-slate-300 hover:text-white font-bold">Copier</button>
          </div>
          <pre class="p-3.5 overflow-x-auto text-emerald-300 font-mono leading-relaxed"><code>${cleanCode}</code></pre>
        </div>
      `;
      const idx = codeBlocks.length;
      codeBlocks.push(blockHtml);
      return `@@CODEBLOCK_${idx}@@`;
    });

    safeText = safeText.replace(/`([^`\n]+)`/g, (match, code) => {
      const cleanInline = code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const idx = inlineCodes.length;
      inlineCodes.push(`<code class="bg-[#EDE7FF] dark:bg-[#111536] text-[#6929E8] dark:text-[#C4B5FD] px-1.5 py-0.5 rounded font-mono text-xs">${cleanInline}</code>`);
      return `@@INLINECODE_${idx}@@`;
    });

    safeText = safeText.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    let html = safeText
      .replace(/^#### (.*$)/gm, '<h5 class="font-heading font-extrabold text-[#6929E8] dark:text-[#C4B5FD] text-xs uppercase tracking-wider mt-3 mb-1">$1</h5>')
      .replace(/^### (.*$)/gm, '<h4 class="font-heading font-black text-[#6929E8] dark:text-[#A78BFA] text-sm mt-3 mb-1.5">$1</h4>')
      .replace(/^## (.*$)/gm, '<h3 class="font-heading font-black text-base mt-3.5 mb-2 pb-1 border-b border-slate-200 dark:border-slate-700">$1</h3>')
      .replace(/^# (.*$)/gm, '<h2 class="font-heading font-black text-lg mt-4 mb-2 pb-1 border-b border-slate-200 dark:border-slate-700">$1</h2>')
      .replace(/^&gt; (.*$)/gm, '<blockquote class="border-l-4 border-[#6929E8] pl-3 py-1 my-2 italic bg-[#EDE7FF]/50 dark:bg-[#6929E8]/15 rounded-r-lg">$1</blockquote>')
      .replace(/\*\*(.*?)\*\*/g, '<strong class="font-black">$1</strong>')
      .replace(/(^|[^\*])\*([^\*\n]+)\*/g, '$1<em class="italic">$2</em>');

    codeBlocks.forEach((block, i) => { html = html.replace(`@@CODEBLOCK_${i}@@`, block); });
    inlineCodes.forEach((code, i) => { html = html.replace(`@@INLINECODE_${i}@@`, code); });
    return html;
  }

  sendQuickPrompt(promptText, autoSend = true) {
    const input = document.getElementById('ai-chat-input');
    if (!input) return;
    input.value = promptText;
    if (autoSend) {
      this.sendAIMessage();
    } else {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }
  }

  showAITypingIndicator() {
    const container = document.getElementById('ai-messages-container');
    if (!container) return;
    this.hideAITypingIndicator();
    const typingEl = document.createElement('div');
    typingEl.id = 'ai-typing-indicator';
    typingEl.className = 'flex gap-2.5 justify-start';
    typingEl.innerHTML = `
      <div class="w-8 h-8 rounded-xl bg-[#EDE7FF] text-[#6929E8] flex items-center justify-center flex-shrink-0 mt-1"><i data-lucide="bot" class="w-4 h-4"></i></div>
      <div class="rounded-2xl rounded-bl-sm px-4 py-3 bg-[#F6F7FB] dark:bg-[#1B204A] border border-slate-200 dark:border-slate-700 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-300 font-semibold">
        <span>Binôme IA réfléchit</span>
        <span class="flex gap-1">
          <span class="w-1.5 h-1.5 rounded-full bg-[#6929E8] animate-bounce" style="animation-delay:0ms"></span>
          <span class="w-1.5 h-1.5 rounded-full bg-[#6929E8] animate-bounce" style="animation-delay:150ms"></span>
          <span class="w-1.5 h-1.5 rounded-full bg-[#6929E8] animate-bounce" style="animation-delay:300ms"></span>
        </span>
      </div>
    `;
    container.appendChild(typingEl);
    container.scrollTop = container.scrollHeight;
    if (window.lucide) window.lucide.createIcons();
  }

  hideAITypingIndicator() {
    document.getElementById('ai-typing-indicator')?.remove();
  }

  async sendAIMessage() {
    const input = document.getElementById('ai-chat-input');
    if (!input) return;
    const text = input.value.trim();
    if (!text && !this.currentAttachment) return;

    input.value = '';
    const thread = this.getActiveThread();
    const history = [...(thread.messages || [])];

    history.push({
      role: 'user',
      content: text || (this.currentAttachment ? `Analyse de ${this.currentAttachment.name}` : ''),
      attachmentName: this.currentAttachment ? this.currentAttachment.name : null
    });
    this.saveActiveThreadMessages(history);
    this.renderAI();
    this.showAITypingIndicator();

    const sendBtn = document.getElementById('ai-send-btn');
    if (sendBtn) sendBtn.disabled = true;

    try {
      const response = await window.aiAssistant.processMessage(text, this.currentAttachment, history);
      history.push({ role: 'assistant', content: response.text, action: response.action });
      this.saveActiveThreadMessages(history);
    } catch (err) {
      history.push({ role: 'assistant', content: `Désolé, une erreur est survenue : ${err.message}` });
      this.saveActiveThreadMessages(history);
    } finally {
      this.hideAITypingIndicator();
      this.currentAttachment = null;
      this.updateAttachmentPreview();
      if (sendBtn) sendBtn.disabled = false;
      this.renderAI();
    }
  }

  handleFileUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const previewContainer = document.getElementById('ai-attachment-preview');
    if (previewContainer) {
      previewContainer.classList.remove('hidden');
      previewContainer.innerHTML = `<div class="text-xs bg-[#EDE7FF] text-[#6929E8] px-3 py-1.5 rounded-xl">⏳ Lecture de ${this.escapeHTML(file.name)}...</div>`;
    }

    window.aiAssistant.extractTextFromFile(file).then((content) => {
      this.currentAttachment = { name: file.name, type: file.type, content };
      this.updateAttachmentPreview();
      event.target.value = '';
    }).catch(() => {
      this.currentAttachment = { name: file.name, type: file.type, content: `[Document joint : ${file.name}]` };
      this.updateAttachmentPreview();
      event.target.value = '';
    });
  }

  updateAttachmentPreview() {
    const previewContainer = document.getElementById('ai-attachment-preview');
    if (!previewContainer) return;
    if (this.currentAttachment) {
      previewContainer.classList.remove('hidden');
      previewContainer.innerHTML = `
        <div class="flex items-center justify-between text-xs bg-[#EDE7FF] text-[#6929E8] px-3 py-1.5 rounded-xl">
          <span class="truncate max-w-[260px] font-semibold">📎 ${this.escapeHTML(this.currentAttachment.name)}</span>
          <button onclick="window.appController.removeAttachment()" class="text-rose-600 font-bold ml-2">✕</button>
        </div>
      `;
    } else {
      previewContainer.classList.add('hidden');
      previewContainer.innerHTML = '';
    }
  }

  removeAttachment() {
    this.currentAttachment = null;
    this.updateAttachmentPreview();
  }

  clearAIChat() {
    if (confirm('Effacer les messages de cette discussion ?')) {
      this.saveActiveThreadMessages([]);
      this.renderAI();
    }
  }

  /* ---------------- 3. PAGE PLANNING (JOUR / SEMAINE / MOIS) ---------------- */
  setScheduleSubTab(tab) {
    this.scheduleSubTab = tab;
    this.renderSchedule();
  }

  renderSchedule() {
    ['today', 'week', 'month'].forEach((t) => {
      const btn = document.getElementById(`sched-tab-${t}`);
      if (!btn) return;
      const active = this.scheduleSubTab === t;
      btn.classList.toggle('bg-[#6929E8]', active);
      btn.classList.toggle('text-white', active);
      btn.classList.toggle('text-slate-500', !active);
    });

    const container = document.getElementById('schedule-courses-container');
    if (!container) return;

    if (this.scheduleSubTab === 'today') this.renderScheduleToday(container);
    else if (this.scheduleSubTab === 'week') this.renderScheduleWeek(container);
    else this.renderScheduleMonth(container);

    if (window.lucide) window.lucide.createIcons();
  }

  renderScheduleToday(container) {
    const currentDay = new Date().getDay();
    const dayName = DAYS_FR[currentDay];
    const courses = window.courseManager.getTodayCourses();
    const settings = window.appStorage.getSettings();

    let html = `
      <div class="glass-card p-5 flex items-center justify-between">
        <div>
          <h3 class="font-heading text-xl font-black text-[#111536] dark:text-white">${dayName}</h3>
          <p class="text-xs text-slate-500">${courses.length} cours prévu(s) • Rappel ${settings.courseReminderMinutes || 15} min avant</p>
        </div>
        <button onclick="window.appController.openAddCourseModal()" class="btn-etudia-secondary px-3.5 py-2 text-xs">+ Cours</button>
      </div>
    `;

    if (courses.length === 0) {
      html += `
        <div class="glass-card p-8 text-center text-slate-500">
          <div class="font-bold text-base text-[#111536] dark:text-white">Aucun cours aujourd'hui</div>
          <p class="text-xs mt-1">Ajoute un cours ou passe à la vue Semaine / Mois.</p>
        </div>
      `;
    } else {
      html += `<div class="space-y-3">${courses.map((c) => this.renderCourseCardHTML(c)).join('')}</div>`;
    }

    container.innerHTML = html;
  }

  renderScheduleWeek(container) {
    const daysSelector = DAYS_SHORT_FR.map((dShort, idx) => {
      const count = window.courseManager.getCoursesForDay(idx).length;
      const isSelected = this.selectedWeekDay === idx;
      return `
        <button onclick="window.appController.selectWeekDay(${idx})" class="flex-1 min-w-[54px] py-2.5 px-1 rounded-xl text-center transition ${isSelected ? 'bg-[#6929E8] text-white font-bold shadow' : 'bg-white dark:bg-[#14193D] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'}">
          <div class="text-xs">${dShort}</div>
          <div class="text-[10px] opacity-80 mt-0.5">${count}</div>
        </button>
      `;
    }).join('');

    const currentDayCourses = window.courseManager.getCoursesForDay(this.selectedWeekDay);
    const dayName = DAYS_FR[this.selectedWeekDay];

    let html = `
      <div class="flex gap-1.5 overflow-x-auto pb-1">${daysSelector}</div>
      <div class="flex items-center justify-between pt-1">
        <h3 class="font-heading font-bold text-[#111536] dark:text-white text-base">${dayName} (${currentDayCourses.length} cours)</h3>
      </div>
    `;

    if (currentDayCourses.length === 0) {
      html += `<div class="glass-card p-6 text-center text-slate-500 text-sm">Aucun cours enregistré pour le ${dayName}.</div>`;
    } else {
      html += `<div class="space-y-3">${currentDayCourses.map((c) => this.renderCourseCardHTML(c)).join('')}</div>`;
    }
    container.innerHTML = html;
  }

  renderScheduleMonth(container) {
    const year = this.calendarYear;
    const month = this.calendarMonth;
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7; // Lundi = 0
    const monthName = firstDay.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    const allCourses = window.courseManager.getAll();
    const allTasks = window.taskManager.getAll();

    let cells = '';
    for (let i = 0; i < startOffset; i++) {
      cells += `<div class="p-2 rounded-xl bg-slate-50/50 dark:bg-white/5 min-h-[64px]"></div>`;
    }

    for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
      const dateObj = new Date(year, month, dayNum);
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      const dow = dateObj.getDay();
      const dayCourses = allCourses.filter((c) => Number(c.day) === dow);
      const dayTasks = allTasks.filter((t) => t.date === dateStr);
      const isSelected = this.calendarSelectedDate === dateStr;
      const isToday = dateStr === new Date().toISOString().split('T')[0];

      cells += `
        <button onclick="window.appController.selectCalendarDate('${dateStr}')" class="p-2 rounded-xl border text-left min-h-[68px] flex flex-col justify-between transition ${isSelected ? 'border-[#6929E8] bg-[#EDE7FF]/70 dark:bg-[#6929E8]/25' : 'border-slate-200/70 dark:border-slate-800 bg-white dark:bg-[#14193D] hover:border-[#8955F5]'}">
          <span class="text-xs font-bold ${isToday ? 'w-6 h-6 rounded-full bg-[#6929E8] text-white inline-flex items-center justify-center' : 'text-[#111536] dark:text-white'}">${dayNum}</span>
          <div class="flex flex-wrap gap-1 mt-1">
            ${dayCourses.length > 0 ? `<span class="px-1.5 py-0.5 rounded bg-[#EDE7FF] text-[#6929E8] text-[9px] font-bold">${dayCourses.length}c</span>` : ''}
            ${dayTasks.length > 0 ? `<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-[#18B981] text-[9px] font-bold">${dayTasks.length}d</span>` : ''}
          </div>
        </button>
      `;
    }

    // Détail du jour sélectionné
    const selDateObj = new Date(this.calendarSelectedDate + 'T12:00:00');
    const selDow = selDateObj.getDay();
    const selCourses = window.courseManager.getCoursesForDay(selDow);
    const selTasks = allTasks.filter((t) => t.date === this.calendarSelectedDate);

    container.innerHTML = `
      <div class="glass-card p-5 space-y-4">
        <div class="flex items-center justify-between">
          <button onclick="window.appController.changeCalendarMonth(-1)" class="btn-etudia-secondary px-3 py-1.5 text-xs">←</button>
          <h3 class="font-heading font-black text-base sm:text-lg capitalize text-[#111536] dark:text-white">${monthName}</h3>
          <button onclick="window.appController.changeCalendarMonth(1)" class="btn-etudia-secondary px-3 py-1.5 text-xs">→</button>
        </div>
        <div class="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold text-slate-400">
          <div>Lun</div><div>Mar</div><div>Mer</div><div>Jeu</div><div>Ven</div><div>Sam</div><div>Dim</div>
        </div>
        <div class="grid grid-cols-7 gap-1.5">${cells}</div>
      </div>

      <div class="glass-card p-5 space-y-3">
        <h4 class="font-heading font-bold text-sm text-[#111536] dark:text-white">
          Événements du ${selDateObj.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
        </h4>
        ${selCourses.length === 0 && selTasks.length === 0
          ? `<div class="text-xs text-slate-400">Aucun cours ni devoir prévu à cette date.</div>`
          : `
            <div class="space-y-2">
              ${selCourses.map((c) => this.renderCourseCardHTML(c)).join('')}
              ${selTasks.map((t) => `
                <div class="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between text-xs">
                  <span><b>Devoir :</b> ${this.escapeHTML(t.title)} (${t.time || '18:00'})</span>
                  <span class="font-bold text-[#18B981]">${t.done ? 'Terminé' : 'À faire'}</span>
                </div>
              `).join('')}
            </div>
          `}
      </div>
    `;
  }

  changeCalendarMonth(delta) {
    this.calendarMonth += delta;
    if (this.calendarMonth < 0) { this.calendarMonth = 11; this.calendarYear -= 1; }
    if (this.calendarMonth > 11) { this.calendarMonth = 0; this.calendarYear += 1; }
    this.renderSchedule();
  }

  selectCalendarDate(dateStr) {
    this.calendarSelectedDate = dateStr;
    this.renderSchedule();
  }

  selectWeekDay(dayIdx) {
    this.selectedWeekDay = dayIdx;
    this.renderSchedule();
  }

  renderCourseCardHTML(c) {
    return `
      <div class="p-4 rounded-2xl glass-card flex items-start justify-between gap-3 relative overflow-hidden">
        <div class="absolute left-0 top-0 bottom-0 w-1.5" style="background-color: ${c.color || '#6929E8'}"></div>
        <div class="pl-2 flex-1 min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#EDE7FF] text-[#6929E8]">
              ${c.startTime} - ${c.endTime}
            </span>
            <span class="text-xs text-slate-500 dark:text-slate-300 font-semibold">📍 ${this.escapeHTML(c.room || 'Salle à définir')}</span>
          </div>
          <h4 class="font-heading font-extrabold text-base text-[#111536] dark:text-white mt-2">${this.escapeHTML(c.subject)}</h4>
          ${c.teacher ? `<p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">👨‍🏫 ${this.escapeHTML(c.teacher)}</p>` : ''}
          ${(c.videoUrl || c.photoUrl || c.summary) ? `
            <div class="flex flex-wrap items-center gap-2 mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              ${c.videoUrl ? `<button onclick="window.appController.openCourseVideo('${encodeURIComponent(c.videoUrl)}', '${encodeURIComponent(c.subject)}')" class="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 font-bold text-xs">▶ Vidéo</button>` : ''}
              ${c.photoUrl ? `<a href="${c.photoUrl}" target="_blank" rel="noopener" class="px-2.5 py-1 rounded-lg bg-[#EDE7FF] text-[#6929E8] font-bold text-xs">📸 Photo ↗</a>` : ''}
              ${c.summary ? `
                <button onclick="this.nextElementSibling.classList.toggle('hidden')" class="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-[#18B981] font-bold text-xs">📑 Résumé</button>
                <div class="hidden w-full mt-2 p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#1B204A] text-xs whitespace-pre-wrap">${this.escapeHTML(c.summary)}</div>
              ` : ''}
            </div>
          ` : ''}
        </div>
        <div class="flex items-center gap-1">
          <button onclick="window.appController.openEditCourseModal('${c.id}')" class="p-2 text-slate-400 hover:text-[#6929E8]" title="Modifier"><i data-lucide="pencil" class="w-4 h-4"></i></button>
          <button onclick="window.appController.deleteCourse('${c.id}')" class="p-2 text-slate-400 hover:text-rose-600" title="Supprimer"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
        </div>
      </div>
    `;
  }

  deleteCourse(id) {
    if (confirm('Voulez-vous vraiment supprimer ce cours ?')) {
      window.courseManager.deleteCourse(id);
      this.renderSchedule();
      if (this.currentTab === 'home') this.renderHome();
    }
  }

  /* ---------------- 4. PAGE DEVOIRS (À FAIRE / EN COURS / TERMINÉS) ---------------- */
  renderTasks() {
    const stats = window.taskManager.getStatsSummary();
    const statsEl = document.getElementById('tasks-stats-card');
    if (statsEl) {
      statsEl.innerHTML = `
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="space-y-1 flex-1">
            <div class="flex items-center justify-between text-xs font-bold">
              <span class="text-[#111536] dark:text-white">Progression globale des devoirs</span>
              <span class="text-[#6929E8] dark:text-[#A78BFA]">${stats.completionRate}% (${stats.allDone}/${stats.allTotal})</span>
            </div>
            <div class="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div class="h-full bg-gradient-to-r from-[#6929E8] to-[#18B981] rounded-full transition-all" style="width:${stats.completionRate}%"></div>
            </div>
          </div>
          <div class="flex items-center gap-4 text-xs font-bold">
            <span class="px-3 py-1.5 rounded-xl bg-[#EDE7FF] text-[#6929E8]">Série : ${stats.streak}j 🔥</span>
          </div>
        </div>
      `;
    }

    ['all', 'pending', 'in_progress', 'done'].forEach((f) => {
      const btn = document.getElementById(`filter-task-${f}`);
      if (!btn) return;
      const active = this.taskFilter === f;
      btn.classList.toggle('bg-[#6929E8]', active);
      btn.classList.toggle('text-white', active);
      btn.classList.toggle('text-slate-500', !active);
    });

    const listEl = document.getElementById('tasks-list-container');
    if (!listEl) return;

    let tasks = window.taskManager.getAll();
    if (this.taskFilter === 'pending') tasks = tasks.filter((t) => !t.done && t.status !== 'in_progress');
    else if (this.taskFilter === 'in_progress') tasks = tasks.filter((t) => !t.done && t.status === 'in_progress');
    else if (this.taskFilter === 'done') tasks = tasks.filter((t) => t.done);

    const q = (this.taskSearchQuery || '').trim().toLowerCase();
    if (q) {
      tasks = tasks.filter((t) => t.title.toLowerCase().includes(q) || (t.subject || '').toLowerCase().includes(q) || (t.description || '').toLowerCase().includes(q));
    }

    if (this.taskSortBy === 'priority') {
      const weight = { high: 0, medium: 1, low: 2 };
      tasks.sort((a, b) => (weight[a.priority] ?? 1) - (weight[b.priority] ?? 1));
    } else {
      tasks.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
    }

    if (tasks.length === 0) {
      listEl.innerHTML = `
        <div class="glass-card p-8 text-center text-slate-500">
          <div class="font-bold text-base text-[#111536] dark:text-white">Aucun devoir dans cette vue</div>
          <p class="text-xs mt-1">Crée un devoir avec le bouton « Nouveau devoir ».</p>
        </div>
      `;
      return;
    }

    const prioBadges = {
      high: '<span class="px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/40 text-rose-600 text-[10px] font-bold">Haute</span>',
      medium: '<span class="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-600 text-[10px] font-bold">Moyenne</span>',
      low: '<span class="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 text-[10px] font-bold">Basse</span>'
    };

    listEl.innerHTML = tasks.map((t) => `
      <div class="glass-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex items-start gap-3 flex-1 min-w-0">
          <button onclick="window.appController.checkTask('${t.id}')" class="w-7 h-7 rounded-xl border-2 flex items-center justify-center flex-shrink-0 mt-0.5 transition ${t.done ? 'bg-[#18B981] border-[#18B981] text-white font-black' : 'border-[#6929E8] text-transparent hover:bg-[#EDE7FF]'}">✓</button>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <h4 class="font-heading font-bold text-sm sm:text-base ${t.done ? 'line-through text-slate-400' : 'text-[#111536] dark:text-white'}">${this.escapeHTML(t.title)}</h4>
              ${prioBadges[t.priority || 'medium'] || ''}
              ${t.subject ? `<span class="px-2 py-0.5 rounded-md bg-[#EDE7FF] text-[#6929E8] text-[10px] font-bold">${this.escapeHTML(t.subject)}</span>` : ''}
            </div>
            ${t.description ? `<p class="text-xs text-slate-500 dark:text-slate-400 mt-1">${this.escapeHTML(t.description)}</p>` : ''}
            <div class="text-[11px] text-slate-400 mt-1.5 flex items-center gap-2">
              <span>📅 Échéance : ${t.date} à ${t.time || '18:00'}</span>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-2 self-end sm:self-center">
          <select onchange="window.appController.changeTaskStatus('${t.id}', this.value)" class="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F6F7FB] dark:bg-[#1B204A] text-xs font-semibold">
            <option value="todo" ${t.status === 'todo' ? 'selected' : ''}>À faire</option>
            <option value="in_progress" ${t.status === 'in_progress' ? 'selected' : ''}>En cours</option>
            <option value="done" ${t.status === 'done' ? 'selected' : ''}>Terminé</option>
          </select>
          <button onclick="window.appController.openEditTaskModal('${t.id}')" class="p-2 text-slate-400 hover:text-[#6929E8]" title="Modifier"><i data-lucide="pencil" class="w-4 h-4"></i></button>
          <button onclick="window.appController.deleteTask('${t.id}')" class="p-2 text-slate-400 hover:text-rose-500" title="Supprimer"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
        </div>
      </div>
    `).join('');

    if (window.lucide) window.lucide.createIcons();
  }

  setTaskFilter(filter) { this.taskFilter = filter; this.renderTasks(); }
  changeTaskStatus(id, status) {
    window.taskManager.setTaskStatus(id, status);
    this.renderTasks();
    if (this.currentTab === 'home') this.renderHome();
  }
  checkTask(id) {
    window.taskManager.toggleDone(id);
    if (this.currentTab === 'tasks') this.renderTasks();
    if (this.currentTab === 'home') this.renderHome();
  }
  deleteTask(id) {
    window.taskManager.deleteTask(id);
    this.renderTasks();
    if (this.currentTab === 'home') this.renderHome();
  }

  /* ---------------- 5. PAGE RÉVISIONS (FICHES + QUIZ + IA) ---------------- */
  renderRevisions() {
    const revisions = window.appStorage.getRevisions();
    const mastered = revisions.filter((r) => r.mastered || r.progress >= 100).length;
    const summaryBar = document.getElementById('revisions-summary-bar');
    if (summaryBar) {
      const pct = revisions.length > 0 ? Math.round((mastered / revisions.length) * 100) : 0;
      summaryBar.innerHTML = `
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div class="text-xs font-bold text-[#6929E8]">Objectif de révision global</div>
            <div class="font-heading text-lg font-black text-[#111536] dark:text-white">${mastered} / ${revisions.length} fiches maîtrisées (${pct}%)</div>
          </div>
          <div class="w-full sm:w-64 h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div class="h-full bg-[#18B981] rounded-full" style="width:${pct}%"></div>
          </div>
        </div>
      `;
    }

    const container = document.getElementById('revisions-list-container');
    if (!container) return;

    if (revisions.length === 0) {
      container.innerHTML = `<div class="col-span-2 glass-card p-8 text-center text-xs text-slate-500">Aucune fiche de révision. Crée ta première fiche ou génère-la avec Binôme IA !</div>`;
      return;
    }

    container.innerHTML = revisions.map((r) => `
      <div class="glass-card p-5 flex flex-col justify-between space-y-3">
        <div class="space-y-2">
          <div class="flex items-start justify-between gap-2">
            <span class="px-2.5 py-1 rounded-full bg-[#EDE7FF] text-[#6929E8] text-[11px] font-bold">${this.escapeHTML(r.subject)}</span>
            <div class="flex items-center gap-1">
              <button onclick="window.appController.toggleRevisionMastered('${r.id}')" class="px-2 py-1 rounded-lg text-[11px] font-bold ${r.mastered ? 'bg-[#18B981] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}">${r.mastered ? 'Maîtrisé ✓' : 'À revoir'}</button>
              <button onclick="window.appController.openEditRevisionModal('${r.id}')" class="p-1.5 text-slate-400 hover:text-[#6929E8]"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
              <button onclick="window.appController.deleteRevision('${r.id}')" class="p-1.5 text-slate-400 hover:text-rose-500"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
            </div>
          </div>
          <h4 class="font-heading font-bold text-base text-[#111536] dark:text-white">${this.escapeHTML(r.chapter)}</h4>
          <p class="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">${this.escapeHTML(r.content)}</p>
        </div>

        ${Array.isArray(r.quiz) && r.quiz.length > 0 ? `
          <div class="p-3 rounded-xl bg-[#F6F7FB] dark:bg-[#1B204A] space-y-1.5 text-xs">
            <div class="font-bold text-[#6929E8] dark:text-[#C4B5FD]">Quiz rapide :</div>
            <div class="font-semibold">${this.escapeHTML(r.quiz[0].q)}</div>
            <button onclick="this.nextElementSibling.classList.toggle('hidden')" class="text-[11px] font-bold text-[#18B981] hover:underline">Voir la réponse</button>
            <div class="hidden text-slate-600 dark:text-slate-300 italic pt-1 border-t border-slate-200 dark:border-slate-700">${this.escapeHTML(r.quiz[0].a)}</div>
          </div>
        ` : ''}

        <div class="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
          <span class="text-slate-400">Avancement : <b class="text-[#111536] dark:text-white">${r.progress || 0}%</b></span>
          <button onclick="window.appController.askAIAboutRevision('${r.id}')" class="text-[#6929E8] dark:text-[#A78BFA] font-bold hover:underline flex items-center gap-1">
            <i data-lucide="bot" class="w-3.5 h-3.5"></i> Approfondir avec l'IA
          </button>
        </div>
      </div>
    `).join('');

    if (window.lucide) window.lucide.createIcons();
  }

  toggleRevisionMastered(id) {
    const list = window.appStorage.getRevisions().map((r) => (r.id === id ? { ...r, mastered: !r.mastered, progress: !r.mastered ? 100 : 50 } : r));
    window.appStorage.saveRevisions(list);
    this.renderRevisions();
  }

  deleteRevision(id) {
    if (confirm('Supprimer cette fiche de révision ?')) {
      const list = window.appStorage.getRevisions().filter((r) => r.id !== id);
      window.appStorage.saveRevisions(list);
      this.renderRevisions();
    }
  }

  askAIAboutRevision(id) {
    const rev = window.appStorage.getRevisions().find((r) => r.id === id);
    if (!rev) return;
    this.switchTab('ai');
    this.sendQuickPrompt(`Explique-moi clairement ce chapitre et pose-moi 3 questions d'entraînement : ${rev.subject} — ${rev.chapter}. Contenu actuel : ${rev.content}`, true);
  }

  openAddRevisionModal() {
    document.getElementById('revision-modal-title').textContent = 'Nouvelle fiche de révision';
    document.getElementById('revision-form-id').value = '';
    document.getElementById('revision-form-subject').value = '';
    document.getElementById('revision-form-chapter').value = '';
    document.getElementById('revision-form-content').value = '';
    document.getElementById('revision-form-quiz-q').value = '';
    document.getElementById('revision-form-quiz-a').value = '';
    document.getElementById('revision-form-progress').value = 50;
    document.getElementById('revision-modal').classList.remove('hidden');
  }

  openEditRevisionModal(id) {
    const rev = window.appStorage.getRevisions().find((r) => r.id === id);
    if (!rev) return;
    document.getElementById('revision-modal-title').textContent = 'Modifier la fiche';
    document.getElementById('revision-form-id').value = rev.id;
    document.getElementById('revision-form-subject').value = rev.subject;
    document.getElementById('revision-form-chapter').value = rev.chapter;
    document.getElementById('revision-form-content').value = rev.content;
    document.getElementById('revision-form-quiz-q').value = rev.quiz?.[0]?.q || '';
    document.getElementById('revision-form-quiz-a').value = rev.quiz?.[0]?.a || '';
    document.getElementById('revision-form-progress').value = rev.progress || 50;
    document.getElementById('revision-modal').classList.remove('hidden');
  }

  closeRevisionModal() {
    document.getElementById('revision-modal')?.classList.add('hidden');
  }

  async generateRevisionWithAI() {
    const subject = document.getElementById('revision-form-subject').value.trim();
    const chapter = document.getElementById('revision-form-chapter').value.trim();
    if (!subject && !chapter) {
      alert('Saisis d\'abord une matière et un chapitre !');
      return;
    }
    const contentEl = document.getElementById('revision-form-content');
    contentEl.value = '⏳ Génération de ta fiche par Binôme IA...';
    const res = await window.aiAssistant.processMessage(`Génère une fiche de révision synthétique et précise pour : ${subject} — ${chapter}. Donne les définitions clés, formules/règles essentielles et astuces d'examen en 10 lignes max.`);
    if (res && res.text) {
      contentEl.value = res.text.trim();
    }
  }

  submitRevisionForm(e) {
    e.preventDefault();
    const id = document.getElementById('revision-form-id').value;
    const progress = parseInt(document.getElementById('revision-form-progress').value || 50, 10);
    const quizQ = document.getElementById('revision-form-quiz-q').value.trim();
    const quizA = document.getElementById('revision-form-quiz-a').value.trim();

    const payload = {
      id: id || ('rev_' + Date.now()),
      subject: document.getElementById('revision-form-subject').value.trim(),
      chapter: document.getElementById('revision-form-chapter').value.trim(),
      content: document.getElementById('revision-form-content').value.trim(),
      progress,
      mastered: progress >= 100,
      quiz: quizQ ? [{ q: quizQ, a: quizA || 'Réponse libre' }] : [],
      updatedAt: new Date().toISOString()
    };

    let list = window.appStorage.getRevisions();
    if (id) list = list.map((r) => (r.id === id ? payload : r));
    else list.unshift(payload);
    window.appStorage.saveRevisions(list);
    this.closeRevisionModal();
    this.renderRevisions();
  }

  /* ---------------- 6. PAGE SPIRITUALITÉ ---------------- */
  renderSpirituality() {
    const settings = window.appStorage.getSettings();
    const prayers = window.appStorage.getPrayers();
    const nextPrayer = window.prayerService.getNextPrayer(prayers);
    const stats = window.appStorage.getStats();

    const heroEl = document.getElementById('spirituality-hero-card');
    if (heroEl) {
      heroEl.innerHTML = `
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="space-y-1">
            <div class="text-xs font-bold uppercase tracking-wider text-[#C4B5FD]">📍 ${this.escapeHTML(settings.prayerCity || 'Dakar')}</div>
            <h3 class="font-heading text-2xl sm:text-3xl font-black">Prochaine prière : <span class="text-amber-300">${nextPrayer.name}</span> à ${nextPrayer.time}</h3>
            <p class="text-xs text-slate-300">Temps restant : <b class="text-[#18B981]">${nextPrayer.remainingStr}</b></p>
          </div>
          <div class="px-4 py-3 rounded-2xl bg-white/10 border border-white/10 text-center">
            <div class="text-xs text-slate-300">Prières accomplies</div>
            <div class="font-heading text-2xl font-black text-[#18B981]">${Object.values(stats.prayersToday || {}).filter(Boolean).length} / 5</div>
          </div>
        </div>
      `;
    }

    const gridEl = document.getElementById('spirituality-prayers-grid');
    if (gridEl) {
      const names = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
      gridEl.innerHTML = names.map((p) => {
        const isDone = stats.prayersToday && stats.prayersToday[p];
        const isCurrent = nextPrayer.name === p;
        return `
          <button onclick="window.appController.togglePrayerDone('${p}')" class="glass-card p-4 text-center space-y-1.5 border-2 transition ${isCurrent ? 'border-[#6929E8]' : (isDone ? 'border-[#18B981]' : 'border-transparent')}">
            <div class="text-xs font-bold uppercase text-slate-400">${p}</div>
            <div class="font-heading text-2xl font-black text-[#111536] dark:text-white">${prayers[p] || '--:--'}</div>
            <div class="text-xs font-bold ${isDone ? 'text-[#18B981]' : (isCurrent ? 'text-[#6929E8]' : 'text-slate-400')}">
              ${isDone ? '✓ Accomplie' : (isCurrent ? 'Prochaine' : 'Marquer ✓')}
            </div>
          </button>
        `;
      }).join('');
    }

    const citySel = document.getElementById('spirituality-city-select');
    const methodSel = document.getElementById('spirituality-method-select');
    if (citySel) citySel.value = settings.prayerCity || 'Dakar';
    if (methodSel) methodSel.value = String(settings.prayerMethod || 3);
  }

  async updateSpiritualityConfig() {
    const city = document.getElementById('spirituality-city-select')?.value || 'Dakar';
    const method = parseInt(document.getElementById('spirituality-method-select')?.value || 3, 10);
    const settings = window.appStorage.getSettings();
    settings.prayerCity = city;
    settings.prayerMethod = method;
    settings.prayerAutoMode = true;
    window.appStorage.saveSettings(settings);

    await window.prayerService.fetchPrayerTimes(city, 'Senegal', method, true);
    this.renderSpirituality();
    window.notificationManager.sendNotification({
      title: 'Horaires mis à jour 🕌',
      body: `Horaires actualisés pour ${city}.`,
      sound: 'success',
      type: 'prayer'
    });
  }

  /* ---------------- 7. PAGE NOTIFICATIONS ---------------- */
  updateNotificationBadges() {
    const unread = window.notificationManager ? window.notificationManager.getUnreadCount() : 0;
    ['notif-sidebar-badge', 'notif-topbar-badge'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (unread > 0) {
        el.textContent = unread > 99 ? '99+' : String(unread);
        el.classList.remove('hidden');
      } else {
        el.classList.add('hidden');
      }
    });
  }

  setNotifFilter(f) { this.notifFilter = f; this.renderNotifications(); }

  markAllNotificationsRead() {
    window.notificationManager.markAllAsRead();
    this.renderNotifications();
  }

  renderNotifications() {
    ['all', 'course', 'task', 'prayer', 'info'].forEach((f) => {
      const btn = document.getElementById(`notif-filter-${f}`);
      if (!btn) return;
      const active = this.notifFilter === f;
      btn.classList.toggle('bg-[#6929E8]', active);
      btn.classList.toggle('text-white', active);
      btn.classList.toggle('text-slate-500', !active);
    });

    const container = document.getElementById('notifications-list-container');
    if (!container) return;

    let list = window.appStorage.getNotifications();
    if (this.notifFilter !== 'all') {
      list = list.filter((n) => (n.type || 'info') === this.notifFilter);
    }

    if (list.length === 0) {
      container.innerHTML = `<div class="glass-card p-8 text-center text-xs text-slate-500">Aucune notification dans cette catégorie.</div>`;
      return;
    }

    container.innerHTML = list.map((n) => `
      <div class="glass-card p-4 flex items-start justify-between gap-3 ${!n.read ? 'border-l-4 border-l-[#6929E8]' : 'opacity-80'}">
        <div class="space-y-1 flex-1">
          <div class="flex items-center gap-2 text-[10px] font-bold uppercase text-[#6929E8] dark:text-[#C4B5FD]">
            <span>${this.escapeHTML(n.type || 'info')}</span>
            <span>•</span>
            <span class="text-slate-400">${new Date(n.createdAt).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
            ${!n.read ? '<span class="px-1.5 py-0.5 rounded bg-[#6929E8] text-white text-[9px]">Nouveau</span>' : ''}
          </div>
          <h4 class="font-bold text-sm text-[#111536] dark:text-white">${this.escapeHTML(n.title)}</h4>
          <p class="text-xs text-slate-500 dark:text-slate-400">${this.escapeHTML(n.body)}</p>
        </div>
        <div class="flex items-center gap-1">
          ${!n.read ? `<button onclick="window.notificationManager.markAsRead('${n.id}'); window.appController.renderNotifications();" class="px-2.5 py-1 rounded-lg bg-[#EDE7FF] text-[#6929E8] text-[11px] font-bold">Lu</button>` : ''}
          <button onclick="window.notificationManager.deleteNotification('${n.id}'); window.appController.renderNotifications();" class="p-1.5 text-slate-400 hover:text-rose-500"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
        </div>
      </div>
    `).join('');

    if (window.lucide) window.lucide.createIcons();
  }

  /* ---------------- 8. PAGE PROFIL ---------------- */
  renderProfile() {
    const settings = window.appStorage.getSettings();
    const user = window.authManager ? window.authManager.getUser() : null;
    const displayName = (user && user.name) ? user.name : (settings.userName || 'Étudiant');
    const displayEmail = (user && user.email) ? user.email : 'Compte local (non synchronisé)';

    document.getElementById('profile-card-name').textContent = displayName;
    document.getElementById('profile-card-email').textContent = displayEmail;

    const badge = document.getElementById('profile-card-badge');
    if (badge) {
      badge.textContent = (user && user.role === 'admin') ? 'Fondateur ETUD\'IA 👑' : `${settings.userLevel || 'Étudiant'} • ${settings.userField || 'ETUD\'IA'}`;
    }

    const avatarPreview = document.getElementById('profile-avatar-preview');
    if (avatarPreview) {
      if (settings.userAvatarUrl) {
        avatarPreview.innerHTML = `<img src="${this.escapeHTML(settings.userAvatarUrl)}" alt="${this.escapeHTML(displayName)}" class="w-full h-full object-cover">`;
      } else {
        avatarPreview.textContent = displayName.substring(0, 2).toUpperCase();
      }
    }

    document.getElementById('profile-input-name').value = displayName;
    document.getElementById('profile-input-email').value = displayEmail;
    document.getElementById('profile-input-level').value = settings.userLevel || '';
    document.getElementById('profile-input-field').value = settings.userField || '';
    document.getElementById('profile-input-school').value = settings.userSchool || '';
    document.getElementById('profile-input-avatar').value = settings.userAvatarUrl || '';

    const isAuth = window.authManager && window.authManager.isAuthenticated();
    document.getElementById('profile-auth-action-btn')?.classList.toggle('hidden', isAuth);
    document.getElementById('profile-logout-btn')?.classList.toggle('hidden', !isAuth);
  }

  saveProfileFromForm() {
    const settings = window.appStorage.getSettings();
    settings.userName = document.getElementById('profile-input-name')?.value.trim() || 'Étudiant';
    settings.userLevel = document.getElementById('profile-input-level')?.value.trim() || '';
    settings.userField = document.getElementById('profile-input-field')?.value.trim() || '';
    settings.userSchool = document.getElementById('profile-input-school')?.value.trim() || '';
    settings.userAvatarUrl = document.getElementById('profile-input-avatar')?.value.trim() || '';
    window.appStorage.saveSettings(settings);
    this.checkAuthUI();
    this.renderProfile();
    window.notificationManager.sendNotification({
      title: 'Profil mis à jour ✓',
      body: 'Tes informations académiques ont été enregistrées.',
      sound: 'success',
      type: 'info'
    });
  }

  /* ---------------- 9. PAGE PARAMÈTRES ---------------- */
  renderSettings() {
    const settings = window.appStorage.getSettings();
    const soundSelect = document.getElementById('setting-sound-type');
    if (soundSelect) soundSelect.value = settings.soundType || 'doux';
    const volumeSlider = document.getElementById('setting-volume');
    if (volumeSlider) volumeSlider.value = settings.soundVolume ?? 0.8;
    const courseReminder = document.getElementById('setting-course-reminder');
    if (courseReminder) courseReminder.value = settings.courseReminderMinutes || 15;
    const apiKeyInput = document.getElementById('setting-gemini-key');
    if (apiKeyInput) apiKeyInput.value = settings.geminiApiKey || '';

    const notifBtn = document.getElementById('setting-request-notif-btn');
    if (notifBtn) {
      if (window.notificationManager.hasPermission()) {
        notifBtn.textContent = '✓ Notifications Web Activées';
        notifBtn.disabled = true;
      } else {
        notifBtn.textContent = 'Activer les notifications push web';
        notifBtn.disabled = false;
      }
    }
  }

  saveSettingsFromForm() {
    const settings = window.appStorage.getSettings();
    settings.soundType = document.getElementById('setting-sound-type')?.value || 'doux';
    settings.soundVolume = parseFloat(document.getElementById('setting-volume')?.value || 0.8);
    settings.courseReminderMinutes = parseInt(document.getElementById('setting-course-reminder')?.value || 15, 10);
    settings.geminiApiKey = document.getElementById('setting-gemini-key')?.value.trim() || '';
    window.appStorage.saveSettings(settings);

    window.notificationManager.sendNotification({
      title: 'Paramètres enregistrés ✓',
      body: 'Tes préférences ETUD\'IA ont bien été mises à jour.',
      sound: 'success',
      type: 'info'
    });
  }

  exportUserData() {
    const json = window.appStorage.exportAllData();
    const blob = new Blob([json], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `etudia-sauvegarde-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
  }

  testCurrentSound() {
    const soundType = document.getElementById('setting-sound-type')?.value || window.appStorage.getSettings().soundType || 'doux';
    const volume = parseFloat(document.getElementById('setting-volume')?.value || 0.8);
    window.soundEngine.setVolume(volume);
    window.soundEngine.playPrayerAlert(soundType);
  }

  /* ---------------- 10. ADMIN ---------------- */
  renderAdmin() {
    if (!window.authManager || !window.authManager.isAdmin()) {
      this.switchTab('home');
      return;
    }
    if (window.adminManager) {
      window.adminManager.loadOverview();
      window.adminManager.loadUsers();
    }
  }

  /* ---------------- MODALS COURS / VIDÉO / DEVOIRS ---------------- */
  openAddCourseModal() {
    document.getElementById('course-modal-title').textContent = 'Ajouter un cours';
    document.getElementById('course-form-id').value = '';
    document.getElementById('course-form-subject').value = '';
    document.getElementById('course-form-day').value = this.selectedWeekDay || 1;
    document.getElementById('course-form-start').value = '08:30';
    document.getElementById('course-form-end').value = '10:30';
    document.getElementById('course-form-room').value = '';
    document.getElementById('course-form-teacher').value = '';
    document.getElementById('course-form-video').value = '';
    document.getElementById('course-form-photo').value = '';
    document.getElementById('course-form-summary').value = '';
    document.getElementById('course-modal').classList.remove('hidden');
  }

  openEditCourseModal(id) {
    const c = window.courseManager.getAll().find((item) => item.id === id);
    if (!c) return;
    document.getElementById('course-modal-title').textContent = 'Modifier le cours';
    document.getElementById('course-form-id').value = c.id;
    document.getElementById('course-form-subject').value = c.subject;
    document.getElementById('course-form-day').value = c.day;
    document.getElementById('course-form-color').value = c.color || '#6929E8';
    document.getElementById('course-form-start').value = c.startTime;
    document.getElementById('course-form-end').value = c.endTime;
    document.getElementById('course-form-room').value = c.room || '';
    document.getElementById('course-form-teacher').value = c.teacher || '';
    document.getElementById('course-form-video').value = c.videoUrl || '';
    document.getElementById('course-form-photo').value = c.photoUrl || '';
    document.getElementById('course-form-summary').value = c.summary || '';
    document.getElementById('course-modal').classList.remove('hidden');
  }

  closeCourseModal() { document.getElementById('course-modal')?.classList.add('hidden'); }

  async generateCourseSummaryWithAI() {
    const subject = document.getElementById('course-form-subject')?.value.trim();
    if (!subject) { alert('Saisis d\'abord le nom de la matière.'); return; }
    const summaryInput = document.getElementById('course-form-summary');
    if (summaryInput) summaryInput.value = '⏳ Génération par Binôme IA...';
    const res = await window.aiAssistant.processMessage(`Génère une fiche de synthèse condensée pour le cours universitaire : ${subject}. Structure : Définitions clés, Règles essentielles, Conseils examen.`);
    if (summaryInput && res && res.text) summaryInput.value = res.text.trim();
  }

  openCourseVideo(encodedUrl, encodedTitle) {
    const rawUrl = decodeURIComponent(encodedUrl);
    const title = decodeURIComponent(encodedTitle || 'Vidéo du cours');
    const modal = document.getElementById('course-video-modal');
    const titleEl = document.getElementById('course-video-modal-title');
    const container = document.getElementById('course-video-player-container');
    if (!modal || !container) return;
    if (titleEl) titleEl.textContent = title;

    let embedHtml = '';
    const ytMatch = rawUrl.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
    if (ytMatch && ytMatch[1]) {
      embedHtml = `<iframe src="https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1" class="w-full h-full border-0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
    } else if (rawUrl.includes('drive.google.com')) {
      embedHtml = `<iframe src="${rawUrl.replace(/\/view.*$/, '/preview')}" class="w-full h-full border-0" allow="autoplay" allowfullscreen></iframe>`;
    } else if (rawUrl.includes('loom.com')) {
      embedHtml = `<iframe src="${rawUrl.replace('/share/', '/embed/')}" class="w-full h-full border-0" allowfullscreen></iframe>`;
    } else {
      embedHtml = `<video src="${rawUrl}" controls autoplay class="w-full h-full object-contain"></video>`;
    }
    container.innerHTML = embedHtml;
    modal.classList.remove('hidden');
  }

  closeCourseVideoModal() {
    document.getElementById('course-video-player-container').innerHTML = '';
    document.getElementById('course-video-modal')?.classList.add('hidden');
  }

  submitCourseForm(e) {
    e.preventDefault();
    const id = document.getElementById('course-form-id').value;
    const courseData = {
      subject: document.getElementById('course-form-subject').value,
      day: parseInt(document.getElementById('course-form-day').value, 10),
      startTime: document.getElementById('course-form-start').value,
      endTime: document.getElementById('course-form-end').value,
      room: document.getElementById('course-form-room').value,
      teacher: document.getElementById('course-form-teacher').value,
      color: document.getElementById('course-form-color').value,
      videoUrl: document.getElementById('course-form-video')?.value.trim() || '',
      photoUrl: document.getElementById('course-form-photo')?.value.trim() || '',
      summary: document.getElementById('course-form-summary')?.value.trim() || ''
    };
    if (id) window.courseManager.updateCourse(id, courseData);
    else window.courseManager.addCourse(courseData);
    this.closeCourseModal();
    this.renderSchedule();
    if (this.currentTab === 'home') this.renderHome();
  }

  openAddTaskModal() {
    document.getElementById('task-modal-title').textContent = 'Nouveau devoir';
    document.getElementById('task-form-id').value = '';
    document.getElementById('task-form-title').value = '';
    document.getElementById('task-form-description').value = '';
    document.getElementById('task-form-subject').value = '';
    document.getElementById('task-form-category').value = 'devoir';
    document.getElementById('task-form-priority').value = 'medium';
    document.getElementById('task-form-status').value = 'todo';
    document.getElementById('task-form-date').value = new Date().toISOString().split('T')[0];
    document.getElementById('task-form-time').value = '18:00';
    document.getElementById('task-modal').classList.remove('hidden');
  }

  openEditTaskModal(id) {
    const t = window.taskManager.getAll().find((item) => item.id === id);
    if (!t) return;
    document.getElementById('task-modal-title').textContent = 'Modifier le devoir';
    document.getElementById('task-form-id').value = t.id;
    document.getElementById('task-form-title').value = t.title;
    document.getElementById('task-form-description').value = t.description || '';
    document.getElementById('task-form-subject').value = t.subject || '';
    document.getElementById('task-form-category').value = t.category || 'devoir';
    document.getElementById('task-form-priority').value = t.priority || 'medium';
    document.getElementById('task-form-status').value = t.status || 'todo';
    document.getElementById('task-form-date').value = t.date;
    document.getElementById('task-form-time').value = t.time || '18:00';
    document.getElementById('task-modal').classList.remove('hidden');
  }

  closeTaskModal() { document.getElementById('task-modal')?.classList.add('hidden'); }

  submitTaskForm(e) {
    e.preventDefault();
    const id = document.getElementById('task-form-id').value;
    const taskData = {
      title: document.getElementById('task-form-title').value,
      description: document.getElementById('task-form-description').value,
      subject: document.getElementById('task-form-subject').value,
      category: document.getElementById('task-form-category').value,
      priority: document.getElementById('task-form-priority').value,
      status: document.getElementById('task-form-status').value,
      date: document.getElementById('task-form-date').value,
      time: document.getElementById('task-form-time').value
    };
    if (id) window.taskManager.updateTask(id, taskData);
    else window.taskManager.addTask(taskData);
    this.closeTaskModal();
    if (this.currentTab === 'tasks') this.renderTasks();
    if (this.currentTab === 'home') this.renderHome();
  }

  /* ---------------- AUTHENTIFICATION & HEADER ---------------- */
  checkAuthUI() {
    const auth = window.authManager;
    const user = auth ? auth.getUser() : null;
    const settings = window.appStorage.getSettings();
    const isAuth = !!(auth && auth.isAuthenticated() && user);
    const isFounder = isAuth && (user.email === 'souleymanediagne740@gmail.com' || user.role === 'admin');

    document.getElementById('landing-auth-buttons')?.classList.toggle('hidden', isAuth);
    document.getElementById('landing-user-profile')?.classList.toggle('hidden', !isAuth);

    const workspaceAdminBtn = document.getElementById('workspace-nav-admin-btn');
    if (workspaceAdminBtn) workspaceAdminBtn.classList.toggle('hidden', !isFounder);

    const displayName = isAuth ? user.name : (settings.userName || 'Étudiant');
    const initials = displayName.substring(0, 2).toUpperCase();
    const avatarCircle = document.getElementById('topbar-avatar-circle');
    if (avatarCircle) {
      if (settings.userAvatarUrl) {
        avatarCircle.innerHTML = `<img src="${this.escapeHTML(settings.userAvatarUrl)}" alt="${this.escapeHTML(displayName)}" class="w-full h-full object-cover">`;
      } else {
        avatarCircle.innerHTML = `<span id="topbar-avatar-initials">${initials}</span>`;
      }
    }

    const dot = document.getElementById('topbar-auth-dot');
    if (dot) {
      dot.classList.toggle('bg-[#18B981]', isAuth);
      dot.classList.toggle('bg-slate-400', !isAuth);
    }

    const dName = document.getElementById('dropdown-user-name');
    const dEmail = document.getElementById('dropdown-user-email');
    if (dName) dName.textContent = displayName + (isFounder ? ' 👑' : '');
    if (dEmail) dEmail.textContent = isAuth ? user.email : 'Mode local invité';

    document.getElementById('dropdown-login-btn')?.classList.toggle('hidden', isAuth);
    document.getElementById('dropdown-logout-btn')?.classList.toggle('hidden', !isAuth);

    if (window.lucide) window.lucide.createIcons();
  }

  openAuthModal(mode = 'login') {
    this.authMode = mode;
    const modal = document.getElementById('auth-modal');
    if (!modal) return;
    const tabLogin = document.getElementById('auth-tab-login');
    const tabRegister = document.getElementById('auth-tab-register');
    const formLogin = document.getElementById('auth-form-login');
    const formRegister = document.getElementById('auth-form-register');

    if (mode === 'login') {
      tabLogin.classList.add('bg-[#6929E8]', 'text-white');
      tabLogin.classList.remove('text-slate-500');
      tabRegister.classList.remove('bg-[#6929E8]', 'text-white');
      tabRegister.classList.add('text-slate-500');
      formLogin.classList.remove('hidden');
      formRegister.classList.add('hidden');
    } else {
      tabRegister.classList.add('bg-[#6929E8]', 'text-white');
      tabRegister.classList.remove('text-slate-500');
      tabLogin.classList.remove('bg-[#6929E8]', 'text-white');
      tabLogin.classList.add('text-slate-500');
      formRegister.classList.remove('hidden');
      formLogin.classList.add('hidden');
    }

    document.getElementById('auth-error-msg')?.classList.add('hidden');
    modal.classList.remove('hidden');
  }

  closeAuthModal() { document.getElementById('auth-modal')?.classList.add('hidden'); }

  async submitLoginForm(e) {
    e.preventDefault();
    const email = document.getElementById('login-email')?.value;
    const pass = document.getElementById('login-password')?.value;
    const errBox = document.getElementById('auth-error-msg');
    const res = await window.authManager.login(email, pass);
    if (res.success) {
      this.closeAuthModal();
      this.checkAuthUI();
      this.openWorkspaceTab(res.user.role === 'admin' ? 'admin' : 'home');
      window.notificationManager.sendNotification({
        title: 'Bon retour sur ETUD\'IA 👋',
        body: `Ravi de te revoir, ${res.user.name}.`,
        sound: 'success',
        type: 'info'
      });
    } else if (errBox) {
      errBox.textContent = res.error;
      errBox.classList.remove('hidden');
    }
  }

  async submitRegisterForm(e) {
    e.preventDefault();
    const name = document.getElementById('register-name')?.value;
    const email = document.getElementById('register-email')?.value;
    const pass = document.getElementById('register-password')?.value;
    const city = document.getElementById('register-city')?.value || 'Dakar';
    const errBox = document.getElementById('auth-error-msg');

    const res = await window.authManager.register(name, email, pass, city);
    if (res.success) {
      this.closeAuthModal();
      this.checkAuthUI();
      this.openWorkspaceTab('home');
      window.notificationManager.sendNotification({
        title: 'Bienvenue sur ETUD\'IA 🌟',
        body: `Compte créé avec succès pour ${res.user.name}.`,
        sound: 'success',
        type: 'info'
      });
    } else if (errBox) {
      errBox.textContent = res.error;
      errBox.classList.remove('hidden');
    }
  }

  handleLogout() {
    if (confirm('Voulez-vous vraiment vous déconnecter d\'ETUD\'IA ?')) {
      window.authManager.logout();
    }
  }

  async fetchAnnouncements() {
    try {
      const res = await fetch('/api/announcements');
      if (res.ok) {
        const data = await res.json();
        const container = document.getElementById('home-announcements-container');
        if (container && data.announcements && data.announcements.length > 0) {
          const ann = data.announcements[0];
          container.classList.remove('hidden');
          container.innerHTML = `
            <div class="p-3.5 rounded-2xl bg-[#EDE7FF] dark:bg-[#6929E8]/25 border border-[#DDD6FE] dark:border-[#6929E8]/40 text-xs flex items-start gap-2.5">
              <span class="text-base">📢</span>
              <div class="flex-1">
                <div class="font-bold text-[#6929E8] dark:text-[#C4B5FD]">${this.escapeHTML(ann.title)}</div>
                <div class="text-[11px] text-[#111536] dark:text-slate-200 mt-0.5">${this.escapeHTML(ann.message)}</div>
              </div>
              <button onclick="this.parentElement.remove()" class="text-slate-400 hover:text-slate-700 p-0.5 font-bold">✕</button>
            </div>
          `;
        }
      }
    } catch (e) {}
  }

  /* ---------------- ÉVÉNEMENTS & PWA ---------------- */
  bindEvents() {
    document.addEventListener('click', (e) => {
      const searchWrap = document.getElementById('workspace-global-search');
      const searchBox = document.getElementById('workspace-search-results');
      if (searchBox && searchWrap && !searchWrap.contains(e.target) && !searchBox.contains(e.target)) {
        searchBox.classList.add('hidden');
      }
      const avatarBtn = document.getElementById('workspace-avatar-btn');
      const profileMenu = document.getElementById('workspace-profile-menu');
      if (profileMenu && avatarBtn && !avatarBtn.contains(e.target) && !profileMenu.contains(e.target)) {
        profileMenu.classList.add('hidden');
      }
    });

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      window.deferredPrompt = e;
      document.querySelectorAll('.pwa-install-banner').forEach((b) => b.classList.remove('hidden'));
    });

    if (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true) {
      document.getElementById('pwa-floating-bar')?.classList.add('hidden');
      document.getElementById('header-pwa-install-btn')?.classList.add('hidden');
    }
  }

  triggerPWAInstall() {
    if (window.deferredPrompt) {
      window.deferredPrompt.prompt();
      window.deferredPrompt.userChoice.then((choice) => {
        if (choice.outcome === 'accepted') {
          document.getElementById('pwa-floating-bar')?.classList.add('hidden');
        }
        window.deferredPrompt = null;
      });
    } else {
      const modal = document.getElementById('pwa-modal');
      if (modal) {
        modal.classList.remove('hidden');
        if (window.lucide) window.lucide.createIcons();
      }
    }
  }
}

window.appController = new AppController();
document.addEventListener('DOMContentLoaded', () => {
  window.appController.init();
});
