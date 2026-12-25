const destinations={"index.html":"dashboard.read","maintenance.html":"repair.read","pm.html":"pm.read","notifications.html":"notifications.read","identity.html":"password.change_self"};
export const destination=value=>Object.hasOwn(destinations,value)?value:"index.html";
export const loginUrl=page=>"./identity.html?next="+encodeURIComponent(destination(page));
export const allowedDestination=(page,permissions)=>permissions.includes(destinations[destination(page)])?destination(page):"index.html";
export const requireLogin=page=>location.replace(loginUrl(page));
export const roleName=role=>({super_admin:"Super Admin",admin:"Admin",staff:"Staff"}[role]||"Viewer");
