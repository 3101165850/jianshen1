@echo off
netsh advfirewall firewall add rule name="RecordSystem-3000-in" dir=in action=allow protocol=TCP localport=3000
netsh advfirewall firewall add rule name="RecordSystem-3000-out" dir=out action=allow protocol=TCP localport=3000
echo Port 3000 opened successfully.
pause
