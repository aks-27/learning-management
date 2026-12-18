import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss']
})
export class LoginComponent implements OnInit {
  form: FormGroup;
  loading = false;
  error = '';

  constructor(
    private fb: FormBuilder,
    private auth: AuthService,
    private router: Router
  ) {
    this.form = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]]
    });
  }

  ngOnInit(): void {
    if (this.auth.isAuthenticated && this.auth.currentUser) {
      this.redirectByRole(this.auth.currentUser.role);
    }
  }

  fillDemo(role: 'candidate' | 'admin'): void {
    if (role === 'admin') {
      this.form.patchValue({
        email: 'admin@examportal.com',
        password: 'Admin@123'
      });
    } else {
      this.form.patchValue({
        email: 'candidate@examportal.com',
        password: 'Candidate@123'
      });
    }
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading = true;
    this.error = '';

    const { email, password } = this.form.value;
    this.auth.login(email, password).subscribe({
      next: (res) => {
        this.loading = false;
        this.redirectByRole(res.user.role);
      },
      error: (err) => {
        this.loading = false;
        this.error = err?.error?.message || 'Unable to sign in. Please check your credentials.';
      }
    });
  }

  private redirectByRole(role: string): void {
    this.router.navigate([role === 'admin' ? '/admin' : '/candidate']);
  }
}
