<?php
require_once API_ROOT . '/config/auth.php';
require_once API_ROOT . '/middlewares/RoleMiddleware.php';
require_once API_ROOT . '/utils/Response.php';
require_once API_ROOT . '/config/database.php';

allowRole(authenticate(), ['ADMIN']);
$db = Database::connect();
$rows = $db->query("SELECT r.RegID, r.CourceID, c.CourseTitle, c.CourseType,
    r.Fname, r.Mname, r.Lname, r.EmailID, r.ContactNo, r.AlternateNo,
    r.State, r.City, r.Pincode, r.Address, r.PaymentMode, r.PaymentStatus, r.Fees,
    r.TransactionID, r.OrderID, r.RegisteredOn
    FROM Registrations r LEFT JOIN Courses c ON c.CourseID = r.CourceID
    ORDER BY r.RegisteredOn DESC, r.RegID DESC")->fetchAll(PDO::FETCH_ASSOC);
jsonResponse(['data' => $rows], 200);
