# Medtronic CareLink

Daten von Medtronic-CareLink-Pumpe und -Sensor in Gladys

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Medtronic CareLink** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Die Integration ist **nur lesend** und liest Ihr CareLink-Cloud-Konto (keine lokale Verbindung). CareLink hat keine öffentliche API: Genutzt wird die inoffizielle der App CareLink Connect, wie in der Home-Assistant-Integration.

1. Melden Sie sich einmal mit dem Anmeldetool carelink-python-client bei CareLink an; es schreibt eine Datei `logindata.json`.
2. Öffnen Sie den Tab **Konfiguration** und fügen Sie das Konto (`username`) sowie die Werte `refresh_token`, `client_id`, `client_secret` und `mag-identifier` ein. Das Zugriffstoken ist optional: Es wird automatisch erneuert, das erneuerte Paar liegt im Datenvolume der Integration.
3. Wählen Sie Region, Glukoseeinheit (mg/dL oder mmol/L) und Grenzwerte, speichern Sie und klicken Sie auf **CareLink-Verbindung testen**.

Bei einem Betreuerkonto tragen Sie auch den zu verfolgenden Patienten ein. Token sind Geheimnisse: Sie landen nie in den Logs. Lehnt CareLink sie ab, zeigt die Integration den Status getrennt: Melden Sie sich neu an und fügen Sie neue Token ein.

## Verwendung

Ein Gerät, **Medtronic pump and sensor**, mit Glukose, Trend (-3 bis 3), aktivem Insulin, Reservoir, Pumpen- und Sensorakku, Restlaufzeit des Sensors und Pumpe in Reichweite. Gladys liest es alle paar Minuten (Aktualisierungsintervall, mindestens eine Minute). Fügen Sie die Merkmale Ihren Dashboards und Szenen hinzu.

## Szenen und Dashboards

- **Auslöser `Glukose außerhalb des Zielbereichs`**: wird ausgelöst, wenn die Glukose in den niedrigen oder hohen Bereich gelangt (Grenzen in mg/dL), einmal pro Überschreitung. Variablen: `level`, `glucose`, `trend`.
- **Auslöser `Verbrauchsmaterial wird knapp`**: wird ausgelöst, wenn Reservoir oder ein Akku seinen Grenzwert unterschreitet. Variablen: `supply`, `value`.
- **Szenenaktion `CareLink-Daten aktualisieren`**: liest sofort und liefert `glucose`, `trend` und `reservoir`.
- **Widget `Diabetes-Status`**: Glukose, Reservoir und aktives Insulin live, Trend und Akkus sowie eine Schaltfläche zum Aktualisieren.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-medtronic-carelink/issues).

Diese Integration ist kein Medizinprodukt und ersetzt nicht die Alarme Ihrer Pumpe.
