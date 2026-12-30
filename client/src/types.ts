export type Status = 'ok' | 'low' | 'out';
export interface Product {
  id: number; name: string; sku: string; barcode: string; category_id: number; supplier_id: number; description: string;
  purchase_price: number; selling_price: number; quantity: number; min_stock: number; image: string | null;
  created_at: string; updated_at: string; category_name: string; supplier_name: string; stock_value: number; status: Status;
}
export interface Transaction {
  id: number; product_id: number | null; product_name: string; product_sku: string; type: 'IN' | 'OUT' | 'ADJUSTMENT';
  quantity: number; previous_stock: number; new_stock: number; unit_cost: number | null; notes: string; created_at: string;
}
export interface Category { id: number; name: string; description: string; product_count: number; quantity: number; value: number }
export interface Supplier {
  id: number; name: string; company_name: string; contact_person: string; email: string; phone: string; address: string; notes: string;
  created_at: string; updated_at: string; product_count: number; transaction_count: number;
}
export interface Summary {
  total_products: number; total_quantity: number; total_value: number; retail_value: number;
  low_stock: number; out_of_stock: number; total_suppliers: number;
}
export interface Settings { business_name: string; user_name: string; user_email: string; currency: string; default_min_stock: string }
