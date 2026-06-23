@echo off
echo 正在开放防火墙端口 3000...
netsh advfirewall firewall add rule name="自律记录系统-3000" dir=in action=allow protocol=TCP localport=3000
netsh advfirewall firewall add rule name="自律记录系统-3000-out" dir=out action=allow protocol=TCP localport=3000
echo.
echo 完成！端口 3000 已开放。
echo.
pause
