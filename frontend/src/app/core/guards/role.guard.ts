import { Injectable } from '@angular/core';
import { CanActivate, ActivatedRouteSnapshot, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { UserRole } from '../models/models';

@Injectable({ providedIn: 'root' })
export class RoleGuard implements CanActivate {
  constructor(private auth: AuthService, private router: Router) {}

  canActivate(route: ActivatedRouteSnapshot): boolean {
    const expectedRole = route.data.role as UserRole | undefined;
    const user = this.auth.currentUser;

    if (!user) {
      this.router.navigate(['/login']);
      return false;
    }

    if (expectedRole && user.role !== expectedRole) {
      this.router.navigate([user.role === 'admin' ? '/admin' : '/candidate']);
      return false;
    }

    return true;
  }
}
