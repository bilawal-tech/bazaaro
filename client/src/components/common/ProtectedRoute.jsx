import { useSelector } from "react-redux";
import { Navigate, Outlet } from 'react-router-dom';
import {selectUser} from '../../redux/slices/authSlice'

// adminOnly: sirf admin. roles: in mein se koi ek role (jaise ['rider']).
function ProtectedRoute({adminOnly = false, roles}){

    const user = useSelector(selectUser)
    const role = user?.user?.role

    if(!user){
        return <Navigate to="/login" replace/> // replace will create the browser history to make sure user will back forward to the page
    }
    if(adminOnly && role !== 'admin'){
        return <Navigate to="/" replace/>
    }
    if(roles && !roles.includes(role)){
        return <Navigate to="/" replace/>
    }
return <Outlet />;
} 
export default ProtectedRoute
