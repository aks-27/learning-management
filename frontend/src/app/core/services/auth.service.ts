import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable } from 'rxjs';
import { map, tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { AuthResponse, User } from '../models/models';

const TOKEN_KEY = 'exam_portal_jwt';
const USER_KEY = 'exam_portal_user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private currentUserSubject: BehaviorSubject<User | null>;
  public currentUser$: Observable<User | null>;

  constructor(private http: HttpClient) {
    const saved = this.loadSavedUser();
    this.currentUserSubject = new BehaviorSubject<User | null>(saved);
    this.currentUser$ = this.currentUserSubject.asObservable();
  }

  public get currentUser(): User | null {
    return this.currentUserSubject.value;
  }

  public get token(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  public get isAuthenticated(): boolean {
    return Boolean(this.token && this.currentUser);
  }

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http
      .post<{ success: boolean; data: AuthResponse }>(`${environment.apiUrl}/auth/login`, {
        email,
        password
      })
      .pipe(
        map((res) => res.data),
        tap((data) => this.persistSession(data))
      );
  }

  register(name: string, email: string, password: string): Observable<AuthResponse> {
    return this.http
      .post<{ success: boolean; data: AuthResponse }>(`${environment.apiUrl}/auth/register`, {
        name,
        email,
        password
      })
      .pipe(
        map((res) => res.data),
        tap((data) => this.persistSession(data))
      );
  }

  refreshProfile(): Observable<User> {
    return this.http
      .get<{ success: boolean; data: { user: User } }>(`${environment.apiUrl}/auth/me`)
      .pipe(
        map((res) => res.data.user),
        tap((user) => {
          localStorage.setItem(USER_KEY, JSON.stringify(user));
          this.currentUserSubject.next(user);
        })
      );
  }

  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this.currentUserSubject.next(null);
  }

  private persistSession(data: AuthResponse): void {
    localStorage.setItem(TOKEN_KEY, data.token);
    localStorage.setItem(USER_KEY, JSON.stringify(data.user));
    this.currentUserSubject.next(data.user);
  }

  private loadSavedUser(): User | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      const token = localStorage.getItem(TOKEN_KEY);
      if (!raw || !token) return null;
      return JSON.parse(raw) as User;
    } catch {
      return null;
    }
  }
}
