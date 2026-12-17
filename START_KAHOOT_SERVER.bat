@echo off
title ENERGY CONNEXION — Kahoot LAN Server
cd /d "%~dp0"
echo Starting Energy Connexion Kahoot Server...
echo If Windows Firewall asks, click "Allow access" so mobile phones on Wi-Fi can join!
python server.py --open
pause
