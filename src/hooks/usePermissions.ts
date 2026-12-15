import { useAuth } from '../context/AuthContext';
import { cargoCan, isManagementCargo, resolveCargo, PermissionAction, PermissionPage } from '../lib/roles';

/** Cargo do usuário logado e o que ele pode fazer em cada página. */
export const usePermissions = () => {
  const { currentUser } = useAuth();
  const cargo = resolveCargo(currentUser);
  return {
    cargo,
    isManagement: isManagementCargo(cargo),
    can: (page: PermissionPage, action: PermissionAction = 'view') => Boolean(currentUser) && cargoCan(cargo, page, action),
  };
};
