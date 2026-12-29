import { NavLink } from 'react-router-dom';
import addProductIcon from '../../assets/Product_Cart.svg';
import listProductIcon from '../../assets/Product_list_icon.svg';
import './Sidebar.css';

const Sidebar = () => {
  return (
    <aside className="sidebar">
      <NavLink
        to="/addproduct"
        className={({ isActive }) =>
          `sidebar-item${isActive ? ' active' : ''}`
        }
      >
        <img src={addProductIcon} alt="" />
        <span>Add Product</span>
      </NavLink>

      <NavLink
        to="/listproduct"
        className={({ isActive }) =>
          `sidebar-item${isActive ? ' active' : ''}`
        }
      >
        <img src={listProductIcon} alt="" />
        <span>Product List</span>
      </NavLink>

      <NavLink
        to="/orders"
        className={({ isActive }) =>
          `sidebar-item${isActive ? ' active' : ''}`
        }
      >
        <span className="sidebar-order-icon" aria-hidden="true">
          #
        </span>
        <span>Orders</span>
      </NavLink>
    </aside>
  );
};

export default Sidebar;
