import { createRouter, createWebHistory } from 'vue-router';
import { auth, homeFor } from '../stores/auth.js';
import AuthLayout from '../layouts/AuthLayout.vue';
import AppLayout from '../layouts/AppLayout.vue';
import LoginView from '../views/auth/LoginView.vue';
import RegisterView from '../views/auth/RegisterView.vue';
import NotFoundView from '../views/NotFoundView.vue';
import StudentHomeView from '../views/student/StudentHomeView.vue';
import StudentReportCreateView from '../views/student/StudentReportCreateView.vue';
import StudentReportEditView from '../views/student/StudentReportEditView.vue';
import ReportDetailView from '../views/reports/ReportDetailView.vue';
import OfficerTasksView from '../views/officer/OfficerTasksView.vue';
import AdminDashboardView from '../views/admin/AdminDashboardView.vue';
import AdminReportsView from '../views/admin/AdminReportsView.vue';
import AdminUsersView from '../views/admin/AdminUsersView.vue';
import AdminCategoriesView from '../views/admin/AdminCategoriesView.vue';
import AdminLocationsView from '../views/admin/AdminLocationsView.vue';

const RootRedirectView = {
  name: 'RootRedirectView',
  render: () => null,
};

const routes = [
  {
    path: '/',
    name: 'root',
    component: RootRedirectView,
    meta: { requiresAuth: true },
  },
  {
    path: '/auth',
    component: AuthLayout,
    meta: { guestOnly: true },
    children: [
      {
        path: '/login',
        name: 'login',
        component: LoginView,
        meta: { guestOnly: true },
      },
      {
        path: '/register',
        name: 'register',
        component: RegisterView,
        meta: { guestOnly: true },
      },
    ],
  },
  {
    path: '/app',
    component: AppLayout,
    meta: { requiresAuth: true },
    children: [
      {
        path: '/mahasiswa',
        name: 'student-home',
        component: StudentHomeView,
        meta: { requiresAuth: true, roles: ['STUDENT'] },
      },
      {
        path: '/mahasiswa/laporan/baru',
        name: 'student-report-create',
        component: StudentReportCreateView,
        meta: { requiresAuth: true, roles: ['STUDENT'] },
      },
      {
        path: '/mahasiswa/laporan/:id/edit',
        name: 'student-report-edit',
        component: StudentReportEditView,
        meta: { requiresAuth: true, roles: ['STUDENT'] },
      },
      {
        path: '/laporan/:id',
        name: 'report-detail',
        component: ReportDetailView,
        meta: { requiresAuth: true },
      },
      {
        path: '/petugas',
        name: 'officer-tasks',
        component: OfficerTasksView,
        meta: { requiresAuth: true, roles: ['OFFICER'] },
      },
      {
        path: '/admin',
        name: 'admin-dashboard',
        component: AdminDashboardView,
        meta: { requiresAuth: true, roles: ['ADMIN'] },
      },
      {
        path: '/admin/laporan',
        name: 'admin-reports',
        component: AdminReportsView,
        meta: { requiresAuth: true, roles: ['ADMIN'] },
      },
      {
        path: '/admin/pengguna',
        name: 'admin-users',
        component: AdminUsersView,
        meta: { requiresAuth: true, roles: ['ADMIN'] },
      },
      {
        path: '/admin/kategori',
        name: 'admin-categories',
        component: AdminCategoriesView,
        meta: { requiresAuth: true, roles: ['ADMIN'] },
      },
      {
        path: '/admin/lokasi',
        name: 'admin-locations',
        component: AdminLocationsView,
        meta: { requiresAuth: true, roles: ['ADMIN'] },
      },
    ],
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: NotFoundView,
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 };
  },
});

router.beforeEach(async (to) => {
  await auth.ensureLoaded();
  const user = auth.state.user;

  if (to.name === 'root') {
    return user ? homeFor(user.role) : { name: 'login' };
  }

  if (to.meta.guestOnly && user) {
    return homeFor(user.role);
  }

  if (to.meta.requiresAuth && !user) {
    return {
      name: 'login',
      query: to.fullPath && to.fullPath !== '/' ? { redirect: to.fullPath } : {},
    };
  }

  if (to.meta.roles && user && !to.meta.roles.includes(user.role)) {
    return homeFor(user.role);
  }

  return true;
});

export default router;
