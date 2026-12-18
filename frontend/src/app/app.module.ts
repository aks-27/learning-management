import { BrowserModule } from '@angular/platform-browser';
import { NgModule } from '@angular/core';
import { HttpClientModule, HTTP_INTERCEPTORS } from '@angular/common/http';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { JwtInterceptor } from './core/interceptors/jwt.interceptor';

import { NavbarComponent } from './shared/components/navbar/navbar.component';
import { LoginComponent } from './features/auth/login/login.component';
import { RegisterComponent } from './features/auth/register/register.component';
import { CandidateDashboardComponent } from './features/candidate/candidate-dashboard/candidate-dashboard.component';
import { ExamRunnerComponent } from './features/candidate/exam-runner/exam-runner.component';
import { ExamResultComponent } from './features/candidate/exam-result/exam-result.component';
import { AdminDashboardComponent } from './features/admin/admin-dashboard/admin-dashboard.component';
import { QuestionManagerComponent } from './features/admin/question-manager/question-manager.component';
import { ResultsViewerComponent } from './features/admin/results-viewer/results-viewer.component';
import { ActivityLogViewerComponent } from './features/admin/activity-log-viewer/activity-log-viewer.component';

@NgModule({
  declarations: [
    AppComponent,
    NavbarComponent,
    LoginComponent,
    RegisterComponent,
    CandidateDashboardComponent,
    ExamRunnerComponent,
    ExamResultComponent,
    AdminDashboardComponent,
    QuestionManagerComponent,
    ResultsViewerComponent,
    ActivityLogViewerComponent
  ],
  imports: [
    BrowserModule,
    HttpClientModule,
    FormsModule,
    ReactiveFormsModule,
    AppRoutingModule
  ],
  providers: [
    {
      provide: HTTP_INTERCEPTORS,
      useClass: JwtInterceptor,
      multi: true
    }
  ],
  bootstrap: [AppComponent]
})
export class AppModule {}
