-- Zakres wyłącznie głosowy: postać asystenta (płeć) nie istnieje.
alter table rozmowy drop column if exists plec;
