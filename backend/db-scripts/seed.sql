INSERT INTO categories (name, description) VALUES
('Fresh Food', 'Meals and staples'),
('Milk & Dairy', 'Morning fresh'),
('Fruits', 'Seasonal picks'),
('Vegetables', 'Farm fresh daily'),
('Meat & Chicken', 'Clean and fresh'),
('Medicines', 'Essential care')
ON CONFLICT DO NOTHING;

INSERT INTO services (name, active) VALUES
('Food', TRUE), ('Medicines', TRUE), ('Milk', TRUE), ('Fruits', TRUE), ('Vegetables', TRUE), ('Birthday Cakes', TRUE)
ON CONFLICT DO NOTHING;
