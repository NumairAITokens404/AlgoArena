
export function getLoggedInUser() {

    const savedUser =
        localStorage.getItem("algoarenaUser");

    if (!savedUser) {
        return null;
    }

    try {

        const user =
            JSON.parse(savedUser);

        /*
         * Backend login response uses userId.
         */
        if (!user || !user.userId) {

            localStorage.removeItem(
                "algoarenaUser"
            );

            return null;
        }

        return user;

    } catch (error) {

        console.error(
            "Invalid saved user:",
            error
        );

        localStorage.removeItem(
            "algoarenaUser"
        );

        return null;
    }
}


export function isUserLoggedIn() {

    const user =
        getLoggedInUser();

    return !!(
        user &&
        user.userId
    );
}
export function getLoggedInUserId() {

    const user =
        getLoggedInUser();

    return user
        ? user.userId
        : null;
}


// Accept only same-origin return paths, including the selected problem's query.
export function getAuthRedirect(search) {
    const path = new URLSearchParams(search).get('redirect');
    if (!path?.startsWith('/')) return '/';
    try {
        const destination = new URL(path, window.location.origin);
        return destination.origin === window.location.origin
            ? destination.pathname + destination.search + destination.hash
            : '/';
    } catch {
        return '/';
    }
}
