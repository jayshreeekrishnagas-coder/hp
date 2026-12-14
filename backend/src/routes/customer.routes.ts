import { Router } from 'express';
import { CustomerController } from '../controllers/customer.controller';
import { authenticateOwner } from '../middleware/auth';

const router = Router();

router.get('/search', authenticateOwner, CustomerController.searchCustomers);
router.get('/export', authenticateOwner, CustomerController.exportCustomersExcel);
router.post('/', authenticateOwner, CustomerController.createCustomer);
router.get('/', authenticateOwner, CustomerController.getCustomers);
router.get('/:id', authenticateOwner, CustomerController.getCustomerById);
router.put('/:id', authenticateOwner, CustomerController.updateCustomer);
router.delete('/:id', authenticateOwner, CustomerController.deleteCustomer);
router.post('/:id/restore', authenticateOwner, CustomerController.restoreCustomer);

export default router;
