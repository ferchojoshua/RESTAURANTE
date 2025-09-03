import { Navigate } from "react-router-dom";
import { isUserAuthenticated } from "./AuthStatus";

const PrivateRoute = ({ children }) => {
  const userAuthenticated = isUserAuthenticated();

  if (!userAuthenticated) return <Navigate to="/" replace />;
  return children;
};

export default PrivateRoute;
