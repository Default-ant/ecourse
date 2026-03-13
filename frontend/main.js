// Configuration
const API_URL = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' 
  ? 'http://localhost:8000' 
  : `${window.location.protocol}//${window.location.hostname}:8000`;

// State
let state = {
  user: JSON.parse(localStorage.getItem('user')) || null,
  isLoginMode: true,
  myCourses: [],
  allCourses: []
};

// DOM Elements
const screens = {
  auth: document.getElementById('auth-screen'),
  dashboard: document.getElementById('dashboard-screen')
};

const authForm = document.getElementById('auth-form');
const toggleAuthText = document.getElementById('toggle-auth');
const roleGroup = document.getElementById('role-group');
const authBtn = document.getElementById('auth-btn');
const authError = document.getElementById('auth-error');
const logoutBtn = document.getElementById('logout-btn');
const userDisplay = document.getElementById('user-display');

const instructorPanel = document.getElementById('instructor-panel');
const createCourseForm = document.getElementById('create-course-form');
const exploreSection = document.getElementById('explore-section');
const myCoursesList = document.getElementById('my-courses-list');
const exploreCoursesList = document.getElementById('explore-courses-list');
const dashboardTitle = document.getElementById('dashboard-title');
const coursesHeading = document.getElementById('courses-heading');

// Initialization
function init() {
  if (state.user) {
    showDashboard();
  } else {
    showAuth();
  }
}

// UI Switching
function showAuth() {
  screens.dashboard.classList.remove('active');
  screens.auth.classList.add('active');
}

function showDashboard() {
  screens.auth.classList.remove('active');
  screens.dashboard.classList.add('active');
  userDisplay.textContent = state.user.email + (state.user.is_instructor ? ' (Instructor)' : ' (Student)');
  
  if (state.user.is_instructor) {
    instructorPanel.style.display = 'block';
    exploreSection.style.display = 'none';
    dashboardTitle.textContent = 'Instructor Dashboard';
    coursesHeading.textContent = 'Courses I Teach';
  } else {
    instructorPanel.style.display = 'none';
    exploreSection.style.display = 'block';
    dashboardTitle.textContent = 'Student Dashboard';
    coursesHeading.textContent = 'My Enrolled Courses';
  }
  
  loadDashboardData();
}

toggleAuthText.addEventListener('click', () => {
  state.isLoginMode = !state.isLoginMode;
  if (state.isLoginMode) {
    roleGroup.style.display = 'none';
    authBtn.textContent = 'Log In';
    toggleAuthText.previousSibling.textContent = "Don't have an account? ";
    toggleAuthText.textContent = "Sign Up";
  } else {
    roleGroup.style.display = 'flex';
    authBtn.textContent = 'Sign Up';
    toggleAuthText.previousSibling.textContent = "Already have an account? ";
    toggleAuthText.textContent = "Log In";
  }
});

// Authentication
authForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('email').value;
  const password = document.getElementById('password').value;
  const is_instructor = document.getElementById('is_instructor').checked;

  const endpoint = state.isLoginMode ? '/users/login' : '/users/register';
  const payload = state.isLoginMode 
    ? { email, password } 
    : { email, password, is_instructor };

  try {
    const res = await fetch(`${API_URL}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    
    const data = await res.json();
    
    if (!res.ok) {
      throw new Error(data.detail || 'Authentication failed');
    }

    state.user = data;
    localStorage.setItem('user', JSON.stringify(data));
    authError.textContent = '';
    showDashboard();
    
  } catch (err) {
    authError.textContent = err.message;
  }
});

logoutBtn.addEventListener('click', () => {
  state.user = null;
  localStorage.removeItem('user');
  showAuth();
  document.getElementById('email').value = '';
  document.getElementById('password').value = '';
});

// Data Loading
async function loadDashboardData() {
  try {
    // 1. Fetch User's Courses (either enrolled or created)
    const resMy = await fetch(`${API_URL}/users/${state.user.id}/courses`);
    state.myCourses = await resMy.json();
    
    // 2. Fetch All Courses (for students to explore)
    if (!state.user.is_instructor) {
      const resAll = await fetch(`${API_URL}/courses`);
      state.allCourses = await resAll.json();
    }
    
    renderCourses();
  } catch (err) {
    console.error("Failed to load dashboard data:", err);
  }
}

// Course Creation
createCourseForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = document.getElementById('course-title').value;
  const description = document.getElementById('course-desc').value;

  try {
    const res = await fetch(`${API_URL}/courses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, description, owner_id: state.user.id })
    });

    if (res.ok) {
      document.getElementById('course-title').value = '';
      document.getElementById('course-desc').value = '';
      loadDashboardData();
    }
  } catch (err) {
    console.error("Failed to create course", err);
  }
});

// Enrollment
window.enrollInCourse = async function(courseId) {
  try {
    const res = await fetch(`${API_URL}/enroll`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ student_id: state.user.id, course_id: courseId })
    });
    
    if (res.ok) {
      loadDashboardData();
    }
  } catch (err) {
    console.error("Failed to enroll", err);
  }
};

// Rendering
function renderCourses() {
  myCoursesList.innerHTML = '';
  
  if (state.myCourses.length === 0) {
    myCoursesList.innerHTML = `<p style="color: var(--text-secondary)">No courses found. ${state.user.is_instructor ? 'Create one above.' : 'Explore and enroll in courses below.'}</p>`;
  }
  
  // Render My Courses
  state.myCourses.forEach(course => {
    const el = document.createElement('div');
    el.className = 'glass-card course-card';
    el.innerHTML = `
      <h4>${course.title}</h4>
      <p>${course.description}</p>
      <div class="course-card-footer">
        <span>Course ID: #${course.id}</span>
        ${!state.user.is_instructor ? `<span class="enrolled-badge">Enrolled</span>` : `<span class="enrolled-badge">Active</span>`}
      </div>
    `;
    myCoursesList.appendChild(el);
  });

  // Render Explore Courses (Students only)
  if (!state.user.is_instructor) {
    exploreCoursesList.innerHTML = '';
    const myCourseIds = new Set(state.myCourses.map(c => c.id));
    
    const availableCourses = state.allCourses.filter(c => !myCourseIds.has(c.id));
    
    if (availableCourses.length === 0) {
      exploreCoursesList.innerHTML = `<p style="color: var(--text-secondary)">No other courses available right now.</p>`;
    }

    availableCourses.forEach(course => {
      const el = document.createElement('div');
      el.className = 'glass-card course-card';
      el.innerHTML = `
        <h4>${course.title}</h4>
        <p>${course.description}</p>
        <div class="course-card-footer">
          <span>Instructor #${course.owner_id}</span>
          <button class="enroll-btn" onclick="enrollInCourse(${course.id})">Enroll Now</button>
        </div>
      `;
      exploreCoursesList.appendChild(el);
    });
  }
}

// Run
init();
