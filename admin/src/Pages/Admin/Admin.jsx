import { Navigate, Route, Routes } from 'react-router-dom';
import AddProduct from '../../Components/AddProduct/AddProduct';
import ListProduct from '../../Components/ListProduct/ListProduct';
import Orders from '../../Components/Orders/Orders';
import Sidebar from '../../Components/Sidebar/Sidebar';
import './Admin.css';

const Admin = () => {
  return (
    <div className="admin">
      <Sidebar />
      <main className="admin-content">
        <Routes>
          <Route index element={<Navigate to="/listproduct" replace />} />
          <Route path="/addproduct" element={<AddProduct />} />
          <Route path="/listproduct" element={<ListProduct />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="*" element={<Navigate to="/listproduct" replace />} />
        </Routes>
      </main>
    </div>
  );
};

export default Admin;
