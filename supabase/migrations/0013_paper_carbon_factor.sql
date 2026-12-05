-- Update paper's emission factor (kg CO2e saved per kg): 3.5460 -> 5.6735.
--
-- New submissions and still-pending records (re-priced by app.confirm_waste)
-- pick this up. Confirmed records keep their applied_carbon_factor snapshot.

update app.waste_types
   set carbon_factor = 5.6735
 where id = 'paper';
