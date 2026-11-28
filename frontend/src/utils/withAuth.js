import { Navigate } from 'react-router-dom';

function withAuth(Component) {
    return function ProtectedComponent(props) {
        if (!localStorage.getItem('token')) {
            return <Navigate to="/auth" replace />;
        }

        return <Component {...props} />;
    };
}

export default withAuth;
