import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { AuthGuard } from './core/guards/auth.guard';
import { RoleGuard } from './core/guards/role.guard';
import { LoginComponent } from './features/auth/login/login.component';
import { RegisterComponent } from './features/auth/register/register.component';
import { CandidateDashboardComponent } from './features/candidate/candidate-dashboard/candidate-dashboard.component';
import { ExamRunnerComponent } from './features/candidate/exam-runner/exam-runner.component';
import { ExamResultComponent } from './features/candidate/exam-result/exam-result.component';
import { AdminDashboardComponent } from './features/admin/admin-dashboard/admin-dashboard.component';
import { QuestionManagerComponent } from './features/admin/question-manager/question-manager.component';
import { ResultsViewerComponent } from './features/admin/results-viewer/results-viewer.component';
import { ActivityLogViewerComponent } from './features/admin/activity-log-viewer/activity-log-viewer.component';

const routes: Routes = [
  { path: '', redirectTo: '/login', pathMatch: 'full' },
  { path: 'login', component: LoginComponent },
  { path: 'register', component: RegisterComponent },
  {
    path: 'candidate',
    canActivate: [AuthGuard, RoleGuard],
    data: { role: 'candidate' },
    children: [
      { path: '', component: CandidateDashboardComponent },
      { path: 'exam/:attemptId', component: ExamRunnerComponent },
      { path: 'result/:attemptId', component: ExamResultComponent }
    ]
  },
  {
    path: 'admin',
    canActivate: [AuthGuard, RoleGuard],
    data: { role: 'admin' },
    children: [
      { path: '', component: AdminDashboardComponent },
      { path: 'exams/:examId/questions', component: QuestionManagerComponent },
      { path: 'results', component: ResultsViewerComponent },
      { path: 'attempts/:attemptId/activity', component: ActivityLogViewerComponent }
    ]
  },
  { path: '**', redirectTo: '/login' }
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule {}
