/**
 * Global App State Management Engine
 */
const state = {
    habits: JSON.parse(localStorage.getItem('unilife_habits')) || [
        { id: 1, title: 'Programming Infrastructure', desc: 'Maintain algorithm workspace activity pipelines', tracking: [1, 2, 5, 9, 10, 12, 15, 16, 17, 22, 23, 24, 26, 30, 31] },
        { id: 2, title: 'java', desc: 'rgergerg', tracking: [9, 11, 16, 23, 25] }
    ],
    tasks: JSON.parse(localStorage.getItem('unilife_tasks')) || [
        { id: 1, title: 'Python Engine Automation Testing', desc: 'Run validation checks locally on notebook infrastructure scripts', date: '2026-11-23', priority: 5, completed: false },
        { id: 2, title: 'Java Systems Presentation Workspace', desc: 'Refactor visualization presentation deck elements', date: '2026-11-24', priority: 4, completed: false }
    ],
    notes: JSON.parse(localStorage.getItem('unilife_notes')) || [
        { id: 1, title: 'Dart Language Foundations Layout', body: 'Investigate runtime execution optimizations across systems architecture patterns.', date: '2026-11-23' },
        { id: 2, title: 'Software Design Methodology Notation', body: 'Review behavioral structural design patterns and interface segregation limits.', date: '2026-11-23' }
    ],
    profile: JSON.parse(localStorage.getItem('unilife_profile')) || {
        name: 'HASTI KABIRI',
        email: 'Hastikabiri9339@gmail.com',
        dob: '2005-08-21',
        avatarType: 'emoji', 
        avatarValue: '🐱',
        fontSize: 'medium',
        theme: 'cozy-dark',
        volume: 75
    },
    timer: {
        remainingSeconds: 1200, 
        handle: null,
        isRunning: false
    }
};

/**
 * Synchronize current systemic variables into Web LocalStorage vaults
 */
function persistStoreContext() {
    localStorage.setItem('unilife_habits', JSON.stringify(state.habits));
    localStorage.setItem('unilife_tasks', JSON.stringify(state.tasks));
    localStorage.setItem('unilife_notes', JSON.stringify(state.notes));
    localStorage.setItem('unilife_profile', JSON.stringify(state.profile));
}

/**
 * Single Page Application routing configuration layout controller
 */
function executeViewTransition(targetViewId) {
    const sidebarPanel = document.getElementById('global-sidebar');
    
    if (targetViewId === 'view-welcome' || targetViewId === 'view-auth') {
        sidebarPanel.style.display = 'none';
    } else {
        sidebarPanel.style.display = 'flex';
    }

    document.querySelectorAll('.app-view').forEach(view => {
        view.classList.remove('active');
    });
    const targetView = document.getElementById(targetViewId);
    if(targetView) targetView.classList.add('active');

    document.querySelectorAll('.sidebar-panel .sidebar-item').forEach(item => {
        if (item.getAttribute('data-target') === targetViewId) {
            item.classList.add('active');
        } else {
            item.classList.remove('active');
        }
    });

    if (targetViewId === 'view-habits') renderHabitsMatrix();
    if (targetViewId === 'view-todo') renderTaskRegistry();
    if (targetViewId === 'view-notes') renderNotesArchive();
}

/**
 * Component Grid Generator Rendering Logic: Habits Matrix Cards
 */
function renderHabitsMatrix() {
    const container = document.getElementById('habits-list-container');
    if(!container) return;
    container.innerHTML = '';

    state.habits.forEach(habit => {
        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `
            <div class="card-header-wrapper">
                <div class="card-title-group">
                    <strong style="font-size:16px; color:var(--text-main); display: block;">${habit.title}</strong>
                    <p style="font-size:12px; color:var(--text-muted); margin-top:2px;">${habit.desc}</p>
                </div>
                <button class="btn-inline-edit">📝 Edit</button>
            </div>
            <div class="calendar-matrix"></div>
        `;

        card.querySelector('.btn-inline-edit').addEventListener('click', (e) => {
            e.stopPropagation();
            document.getElementById('edit-habit-id').value = habit.id;
            document.getElementById('edit-habit-title').value = habit.title;
            document.getElementById('edit-habit-desc').value = habit.desc;
            executeViewTransition('view-edit-habit');
        });

        const matrixGrid = card.querySelector('.calendar-matrix');
        for (let dayIndex = 1; dayIndex <= 31; dayIndex++) {
            const dayCell = document.createElement('div');
            dayCell.className = `calendar-day ${habit.tracking.includes(dayIndex) ? 'completed' : ''}`;
            dayCell.textContent = dayIndex;
            
            dayCell.addEventListener('click', () => {
                if (habit.tracking.includes(dayIndex)) {
                    habit.tracking = habit.tracking.filter(d => d !== dayIndex);
                } else {
                    habit.tracking.push(dayIndex);
                }
                persistStoreContext();
                renderHabitsMatrix();
            });
            matrixGrid.appendChild(dayCell);
        }
        container.appendChild(card);
    });
}

/**
 * Component Stack Generator Rendering Logic: Priority Task Registry Rows with CRUD Controls
 */
function renderTaskRegistry(filterQuery = '') {
    const container = document.getElementById('todo-list-container');
    if(!container) return;
    container.innerHTML = '';

    const filtered = state.tasks.filter(t => t.title.toLowerCase().includes(filterQuery.toLowerCase()));

    if(filtered.length === 0) {
        container.innerHTML = `<p style="text-align:center; padding:40px; color:var(--text-muted);">No tasks match criteria.</p>`;
        return;
    }

    const orderedTasks = [...filtered].sort((alpha, beta) => beta.priority - alpha.priority);

    orderedTasks.forEach(task => {
        const row = document.createElement('div');
        row.className = `card todo-item ${task.completed ? 'done' : ''}`;
        row.innerHTML = `
            <div class="todo-checkbox"></div>
            <div style="flex:1;">
                <div class="card-header-wrapper" style="margin-bottom:0;">
                    <div class="todo-title" style="font-weight:600; font-size:16px; color:var(--text-main);">${task.title}</div>
                    <div class="note-actions-wrapper">
                        <button class="btn-inline-edit edit-todo-trigger">📝</button>
                        <button class="btn-inline-delete delete-todo-trigger">🗑️</button>
                    </div>
                </div>
                <p style="font-size:13px; color:var(--text-muted); margin: 4px 0 8px 0;">${task.desc}</p>
                <div style="font-size:12px; display:flex; align-items:center;">
                    <span class="priority-badge priority-${task.priority}">Priority ${task.priority}</span>
                    <span style="color:var(--text-muted)">📅 Deadline: ${task.date}</span>
                </div>
            </div>
        `;

        row.querySelector('.todo-checkbox').addEventListener('click', () => {
            task.completed = !task.completed;
            persistStoreContext();
            renderTaskRegistry(filterQuery);
        });

        // کلیک روی ادیت تسک
        row.querySelector('.edit-todo-trigger').addEventListener('click', (e) => {
            e.stopPropagation();
            document.getElementById('edit-todo-id').value = task.id;
            document.getElementById('edit-todo-title').value = task.title;
            document.getElementById('edit-todo-desc').value = task.desc;
            document.getElementById('edit-todo-date').value = task.date;
            
            const radioNode = document.getElementById(`edit-priority-${task.priority}`);
            if(radioNode) radioNode.checked = true;

            executeViewTransition('view-edit-todo');
        });

        // کلیک روی حذف تسک
        row.querySelector('.delete-todo-trigger').addEventListener('click', (e) => {
            e.stopPropagation();
            if(confirm(`Erase assignment task "${task.title}" permanently?`)) {
                state.tasks = state.tasks.filter(t => t.id !== task.id);
                persistStoreContext();
                renderTaskRegistry(filterQuery);
            }
        });

        container.appendChild(row);
    });
}

/**
 * Component Grid Generator Rendering Logic: Study Archives Lecture Notes with full CRUD
 */
function renderNotesArchive(filterQuery = '') {
    const container = document.getElementById('notes-list-container');
    if(!container) return;
    container.innerHTML = '';

    const filteredNotes = state.notes.filter(n => n.title.toLowerCase().includes(filterQuery.toLowerCase()));

    if(filteredNotes.length === 0) {
        container.innerHTML = `<p style="text-align:center; padding:40px; color:var(--text-muted);">Archive notes clear.</p>`;
        return;
    }

    filteredNotes.forEach((note) => {
        const realIndex = state.notes.findIndex(n => n.title === note.title && n.body === note.body);
        
        const element = document.createElement('div');
        element.className = 'card';
        element.style.cursor = 'pointer';
        element.innerHTML = `
            <div class="card-header-wrapper">
                <div class="card-title-group">
                    <strong style="color:var(--accent-pink); font-size:16px; display:block;">${note.title}</strong>
                </div>
                <div class="note-actions-wrapper">
                    <button class="btn-inline-edit edit-note-trigger">📝</button>
                    <button class="btn-inline-delete delete-note-trigger">🗑️</button>
                </div>
            </div>
            <div class="note-summary">${note.body}</div>
            <div class="note-date" style="margin-top:16px;">🔒 modified: ${note.date}</div>
        `;
        
        element.addEventListener('click', (e) => {
            if (e.target.closest('button')) return; 
            alert(`[Lecture Archive sheet]\nTitle: ${note.title}\n\nContents:\n${note.body}`);
        });

        element.querySelector('.edit-note-trigger').addEventListener('click', (e) => {
            e.stopPropagation();
            document.getElementById('edit-note-index').value = realIndex;
            document.getElementById('edit-note-title').value = note.title;
            document.getElementById('edit-note-body').value = note.body;
            executeViewTransition('view-edit-note');
        });

        element.querySelector('.delete-note-trigger').addEventListener('click', (e) => {
            e.stopPropagation();
            if(confirm(`Are you sure you want to completely erase "${note.title}"?`)) {
                state.notes.splice(realIndex, 1);
                persistStoreContext();
                renderNotesArchive(filterQuery);
            }
        });

        container.appendChild(element);
    });
}

/**
 * Functional Profile image rendering subsystems logic path
 */
function renderProfileAvatarVisual() {
    const avatarDisplay = document.getElementById('avatar-display-inside');
    if (!avatarDisplay) return;

    if (state.profile.avatarType === 'image') {
        avatarDisplay.innerHTML = `<img src="${state.profile.avatarValue}" alt="User Custom Avatar">`;
    } else {
        avatarDisplay.innerHTML = state.profile.avatarValue || '🐱';
    }
}

/**
 * Dynamic Global Font Scaling & Theme Processing Engine 
 */
function applyGlobalFontSize(size) {
    document.body.classList.remove('font-size-small', 'font-size-large');
    if (size === 'small') document.body.classList.add('font-size-small');
    if (size === 'large') document.body.classList.add('font-size-large');
    
    const fontSelect = document.getElementById('custom-font-select');
    if (fontSelect) fontSelect.value = size;
}

/**
 * پردازش و اعمال پویا و یکپارچه تم تاریک و روشن روی کل صفحات برنامه
 */
function applyGlobalThemeConfiguration(theme) {
    if (theme === 'light') {
        document.body.classList.add('light-theme-active');
    } else {
        document.body.classList.remove('light-theme-active');
    }
    
    const themeSelect = document.getElementById('custom-theme-select');
    if (themeSelect) themeSelect.value = theme;
}

/**
 * Focus Timer Core parameters controllers
 */
function formatSecondsToDigitalFace(totalSeconds) {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function refreshTimerFaceDisplay() {
    const clockFace = document.getElementById('timer-clock-face');
    if(clockFace) clockFace.textContent = formatSecondsToDigitalFace(state.timer.remainingSeconds);
}

function alterTimerExecutionState() {
    const triggerButton = document.getElementById('timer-state-btn');
    const visualArt = document.getElementById('timer-art');
    
    if (state.timer.isRunning) {
        clearInterval(state.timer.handle);
        state.timer.isRunning = false;
        triggerButton.textContent = "Start";
        visualArt.textContent = "💻  (◣_◢)  ⚡\n";
    } else {
        state.timer.isRunning = true;
        triggerButton.textContent = "Pause";
        visualArt.textContent = "🔥  (⚙️_⚙️)  🔥";
        
        state.timer.handle = setInterval(() => {
            if (state.timer.remainingSeconds > 0) {
                state.timer.remainingSeconds--;
                refreshTimerFaceDisplay();
            } else {
                clearInterval(state.timer.handle);
                state.timer.isRunning = false;
                alert("Focus interval finished completely.");
                state.timer.remainingSeconds = 1200; 
                refreshTimerFaceDisplay();
                triggerButton.textContent = "Start";
                visualArt.textContent = "💻  (◣_◢)  ⚡\n[STRESSED LAPTOP CAT]";
            }
        }, 1000);
    }
}

/**
 * Main Document Content On Load Lifecycle Bootstraps Loops
 */
document.addEventListener('DOMContentLoaded', () => {
    
    // Connect SPA declarations navigation links routers hooks
    document.querySelectorAll('[data-target]').forEach(node => {
        node.addEventListener('click', (event) => {
            event.preventDefault();
            const targetRoute = node.getAttribute('data-target');
            executeViewTransition(targetRoute);
            
            // با خروج از صفحه سفارشی‌سازی، پیام تایید ذخیره را پنهان کن
            const confirmationToast = document.getElementById('save-confirmation-toast');
            if(confirmationToast) confirmationToast.style.display = 'none';
        });
    });

    // Global Font scaling & Theme Engine matrix initialization passes
    if (state.profile && state.profile.fontSize) {
        applyGlobalFontSize(state.profile.fontSize);
    } else {
        state.profile.fontSize = 'medium';
    }

    if (state.profile && state.profile.theme) {
        applyGlobalThemeConfiguration(state.profile.theme);
    } else {
        state.profile.theme = 'cozy-dark';
    }

    // Audio Systems volume sliders percentage dynamic badges link loops
    const volumeSlider = document.getElementById('volume-range-slider');
    const volumePercentLabel = document.getElementById('volume-percentage');
    if (volumeSlider && volumePercentLabel) {
        const cachedVolume = state.profile.volume !== undefined ? state.profile.volume : 75;
        volumeSlider.value = cachedVolume;
        volumePercentLabel.textContent = cachedVolume + '%';

        volumeSlider.addEventListener('input', (e) => {
            volumePercentLabel.textContent = e.target.value + '%';
            state.profile.volume = parseInt(e.target.value, 10);
            persistStoreContext();
        });
    }

    // اصلاح دکمه Save بخش تنظیمات برای ماندن در صفحه و نمایش مسیج لایو
    const customSaveBtn = document.getElementById('custom-save-trigger-btn');
    if (customSaveBtn) {
        customSaveBtn.addEventListener('click', () => {
            const fontSelect = document.getElementById('custom-font-select');
            const themeSelect = document.getElementById('custom-theme-select');
            const confirmationToast = document.getElementById('save-confirmation-toast');
            
            if (fontSelect && themeSelect) {
                state.profile.fontSize = fontSelect.value;
                state.profile.theme = themeSelect.value;
                
                applyGlobalFontSize(fontSelect.value);
                applyGlobalThemeConfiguration(themeSelect.value);
                persistStoreContext();
                
                if(confirmationToast) {
                    confirmationToast.style.display = 'block';
                    setTimeout(() => { confirmationToast.style.display = 'none'; }, 5000);
                }
            }
        });
    }

    // اتصال رویدادهای خروج هم به فرم دایره‌ای کارت پروفایل
    const embeddedLogoutBtn = document.getElementById('profile-logout-trigger');
    if (embeddedLogoutBtn) {
        embeddedLogoutBtn.addEventListener('click', () => {
            if(confirm("Do you want to sign out or switch accounts?")) {
                executeViewTransition('view-auth');
            }
        });
    }

    // Connect Search fields matrices input
    const todoSearch = document.getElementById('todo-search-field');
    if(todoSearch) todoSearch.addEventListener('input', () => renderTaskRegistry(todoSearch.value));

    const noteSearch = document.getElementById('note-search-field');
    if(noteSearch) noteSearch.addEventListener('input', () => renderNotesArchive(noteSearch.value));

    // Date selector dropdown elements state tracking linking loops
    const monthSelect = document.getElementById('habit-month-select');
    const yearSelect = document.getElementById('habit-year-select');
    if(monthSelect && yearSelect) {
        monthSelect.addEventListener('change', () => renderHabitsMatrix());
        yearSelect.addEventListener('change', () => renderHabitsMatrix());
    }

    // Profile Modals framework Avatar configuration actions loaders
    const avatarTrigger = document.getElementById('avatar-trigger-zone');
    const avatarModal = document.getElementById('profile-avatar-modal');
    const closeAvatarModal = document.getElementById('close-avatar-modal-btn');
    const fileUploader = document.getElementById('gallery-image-uploader');

    if (avatarTrigger && avatarModal && closeAvatarModal) {
        avatarTrigger.addEventListener('click', () => avatarModal.classList.add('open-active'));
        closeAvatarModal.addEventListener('click', () => avatarModal.classList.remove('open-active'));
        avatarModal.addEventListener('click', (e) => { if (e.target === avatarModal) avatarModal.classList.remove('open-active'); });
    }

    document.querySelectorAll('.emoji-option-item').forEach(item => {
        item.addEventListener('click', () => {
            state.profile.avatarType = 'emoji';
            state.profile.avatarValue = item.textContent;
            persistStoreContext();
            renderProfileAvatarVisual();
            if (avatarModal) avatarModal.classList.remove('open-active');
        });
    });

    if (fileUploader) {
        fileUploader.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = function(event) {
                state.profile.avatarType = 'image';
                state.profile.avatarValue = event.target.result; 
                persistStoreContext();
                renderProfileAvatarVisual();
                if (avatarModal) avatarModal.classList.remove('open-active');
            };
            reader.readAsDataURL(file);
        });
    }

    // Profiles Data Registry load linkages
    function loadProfileHeader() {
        document.getElementById('profile-name').value = state.profile.name;
        document.getElementById('profile-email').value = state.profile.email;
        document.getElementById('profile-dob').value = state.profile.dob;
        document.getElementById('display-profile-name').textContent = state.profile.name;
        document.getElementById('display-profile-email').textContent = state.profile.email;
        renderProfileAvatarVisual();
    }
    loadProfileHeader();

    document.getElementById('auth-submit-btn').addEventListener('click', () => {
        state.profile.email = document.getElementById('auth-email').value || "Hastikabiri9339@gmail.com";
        persistStoreContext();
        loadProfileHeader();
        executeViewTransition('view-habits');
    });

    // Save New Habit record item
    document.getElementById('save-habit-btn').addEventListener('click', () => {
        const titleInput = document.getElementById('new-habit-title').value.trim();
        const descInput = document.getElementById('new-habit-desc').value.trim();
        if (!titleInput) return alert('Please enter a habit title.');

        state.habits.push({ id: Date.now(), title: titleInput, desc: descInput || "Continuous routine tracking", tracking: [] });
        persistStoreContext();
        document.getElementById('new-habit-title').value = '';
        document.getElementById('new-habit-desc').value = '';
        executeViewTransition('view-habits');
    });

    // Update Extant Habit card specifications modification handler 
    document.getElementById('update-habit-btn').addEventListener('click', () => {
        const targetId = parseInt(document.getElementById('edit-habit-id').value, 10);
        const updatedTitle = document.getElementById('edit-habit-title').value.trim();
        const updatedDesc = document.getElementById('edit-habit-desc').value.trim();
        if (!updatedTitle) return alert('Habit title cannot be empty.');

        const index = state.habits.findIndex(h => h.id === targetId);
        if (index !== -1) {
            state.habits[index].title = updatedTitle;
            state.habits[index].desc = updatedDesc || "Continuous tracking habit matrix loop";
            persistStoreContext();
            executeViewTransition('view-habits');
        }
    });

    // Quick Time presets handlers linkages
    document.querySelectorAll('.preset-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            if(state.timer.isRunning) {
                clearInterval(state.timer.handle);
                state.timer.isRunning = false;
                document.getElementById('timer-state-btn').textContent = "Start";
            }
            state.timer.remainingSeconds = parseInt(btn.getAttribute('data-mins'), 10) * 60;
            refreshTimerFaceDisplay();
        });
    });

    document.getElementById('custom-timer-trigger').addEventListener('click', () => executeViewTransition('view-custom-timer'));
    document.getElementById('save-custom-timer-btn').addEventListener('click', () => {
        const mins = parseInt(document.getElementById('custom-timer-mins').value, 10) || 0;
        const secs = parseInt(document.getElementById('custom-timer-secs').value, 10) || 0;
        state.timer.remainingSeconds = (mins * 60) + secs;
        refreshTimerFaceDisplay();
        executeViewTransition('view-focus');
    });
    document.getElementById('timer-state-btn').addEventListener('click', alterTimerExecutionState);

    // Commit Task Registry Record
    document.getElementById('save-todo-btn').addEventListener('click', () => {
        const title = document.getElementById('new-todo-title').value.trim();
        const desc = document.getElementById('new-todo-desc').value.trim();
        
        const checkedPriorityRadio = document.querySelector('input[name="todo-priority-radio"]:checked');
        const priority = checkedPriorityRadio ? parseInt(checkedPriorityRadio.value, 10) : 3;
        
        let date = document.getElementById('new-todo-date').value;
        if(!title) return alert('Please enter a task title.');
        if(!date) date = "2026-05-16";

        state.tasks.push({ id: Date.now(), title: title, desc: desc, priority: priority, date: date, completed: false });
        persistStoreContext();
        document.getElementById('new-todo-title').value = '';
        document.getElementById('new-todo-desc').value = '';
        executeViewTransition('view-todo');
    });

    // Commit Extant Task changes modification routine
    document.getElementById('update-todo-btn').addEventListener('click', () => {
        const targetId = parseInt(document.getElementById('edit-todo-id').value, 10);
        const updatedTitle = document.getElementById('edit-todo-title').value.trim();
        const updatedDesc = document.getElementById('edit-todo-desc').value.trim();
        const updatedDate = document.getElementById('edit-todo-date').value;
        
        const checkedRadio = document.querySelector('input[name="edit-todo-priority-radio"]:checked');
        const priority = checkedRadio ? parseInt(checkedRadio.value, 10) : 3;

        if(!updatedTitle) return alert('Task title field cannot remain blank.');

        const index = state.tasks.findIndex(t => t.id === targetId);
        if(index !== -1) {
            state.tasks[index].title = updatedTitle;
            state.tasks[index].desc = updatedDesc;
            state.tasks[index].date = updatedDate || "2026-11-23";
            state.tasks[index].priority = priority;
            
            persistStoreContext();
            executeViewTransition('view-todo');
        }
    });

    // Create a new structured Note sheet notebook block
    document.getElementById('save-note-btn').addEventListener('click', () => {
        const title = document.getElementById('new-note-title').value.trim();
        const body = document.getElementById('new-note-body').value.trim();
        if(!title || !body) return alert('Note fields cannot remain blank.');

        state.notes.push({ id: Date.now(), title: title, body: body, date: "2026-05-16" });
        persistStoreContext();
        document.getElementById('new-note-title').value = '';
        document.getElementById('new-note-body').value = '';
        executeViewTransition('view-notes');
    });

    // Update Existing Note card details archive sheet handler logic
    document.getElementById('update-note-btn').addEventListener('click', () => {
        const targetIndex = parseInt(document.getElementById('edit-note-index').value, 10);
        const updatedTitle = document.getElementById('edit-note-title').value.trim();
        const updatedBody = document.getElementById('edit-note-body').value.trim();
        if(!updatedTitle || !updatedBody) return alert('Note fields cannot remain blank.');

        if(state.notes[targetIndex]) {
            state.notes[targetIndex].title = updatedTitle;
            state.notes[targetIndex].body = updatedBody;
            state.notes[targetIndex].date = "2026-05-16"; 
            persistStoreContext();
            executeViewTransition('view-notes');
        }
    });

    // Update Student Profile Settings
    document.getElementById('profile-save-btn').addEventListener('click', () => {
        state.profile.name = document.getElementById('profile-name').value;
        state.profile.email = document.getElementById('profile-email').value;
        state.profile.dob = document.getElementById('profile-dob').value;
        persistStoreContext();
        loadProfileHeader();
        alert('Changes updated successfully.');
        executeViewTransition('view-habits');
    });

    // Handle Forms diagnostics feedback interfaces workflows
    document.getElementById('bug-submit-btn').addEventListener('click', () => {
        if(!document.getElementById('bug-desc').value.trim()) return alert('Please describe the problem.');
        document.getElementById('bug-reporting-form-flow').style.display = 'none';
        document.getElementById('bug-success-splash').style.display = 'block';
    });

    document.getElementById('feature-submit-btn').addEventListener('click', () => {
        if(!document.getElementById('feature-title').value.trim()) return alert('Please specify a title.');
        document.getElementById('feature-request-form-flow').style.display = 'none';
        document.getElementById('feature-success-splash').style.display = 'block';
    });

    // Bootstraps baseline elements calculations
    executeViewTransition('view-welcome');
    refreshTimerFaceDisplay();
});



document.addEventListener("DOMContentLoaded", () => {
    const menuToggle = document.getElementById("menu-toggle");
    const sidebar = document.getElementById("global-sidebar"); 

    if (menuToggle && sidebar) {
        menuToggle.addEventListener("click", () => {
            sidebar.classList.toggle("active");
        });
    }
});