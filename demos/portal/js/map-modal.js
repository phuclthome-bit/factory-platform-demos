        // ==========================================================================
        // XỬ LÝ BẢN ĐỒ VÀ MÁY BAY AVIATION (MAP TRACKING)
        // ==========================================================================
        let leafletMap = null;
        let mapMarker = null;
        let currentMapLoc = 'vn';
        let flightRouteLine = null; // Tuyến đường bay đứt nét

        // Kho dữ liệu tọa độ các chi nhánh
        const mapCoordinates = {
            vn: [24.5, -40.2],
            tr: [40.1, 12.6]
        };

        function updateMapTexts() {
            const t = translations[currentLang];

            document.getElementById('map-modal-title').innerText = t[`mapTitle_${currentMapLoc}`];
            document.getElementById('map-modal-desc').innerText = t[`mapDesc_${currentMapLoc}`];
            document.getElementById('btn-loc-vn').innerText = t.locBtn_vn;
            document.getElementById('btn-loc-tr').innerText = t.locBtn_tr;

            if (mapMarker) {
                mapMarker.bindPopup(t[`mapPopup_${currentMapLoc}`]);
            }
        }

        function changeMapLocation(locId) {
            if (currentMapLoc === locId) return;
            const oldLoc = currentMapLoc;
            currentMapLoc = locId;

            document.getElementById('btn-loc-vn').classList.toggle('active', locId === 'vn');
            document.getElementById('btn-loc-tr').classList.toggle('active', locId === 'tr');
            updateMapTexts();

            if (leafletMap && mapMarker) {
                const startCoords = mapCoordinates[oldLoc];
                const targetCoords = mapCoordinates[locId];

                // 1. Vẽ tuyến đường bay
                if (flightRouteLine) leafletMap.removeLayer(flightRouteLine);
                flightRouteLine = L.polyline([startCoords, targetCoords], {
                    color: '#22d3ee',
                    weight: 2,
                    dashArray: '10, 15',
                    className: 'aviation-route'
                }).addTo(leafletMap);

                // 2. Ẩn điểm ghim đỏ tại bến cũ
                mapMarker.closePopup();
                mapMarker.setOpacity(0);

                // 3. Xoay góc máy bay chuẩn xác dọc theo hướng di chuyển
                const tracker = document.getElementById('tracking-plane');
                const planeModel = document.getElementById('map-plane-model');
                tracker.style.display = 'block';
                tracker.style.opacity = '1';

                const isMovingWest = targetCoords[1] < startCoords[1];

                // Mặc định CSS đã bẻ mũi máy bay chĩa sang Phải.
                if (isMovingWest) {
                    // Bay VN -> TR. Lật lại sang trái và chúi mũi hướng 20 độ theo đúng bản đồ
                    planeModel.style.transform = `scale(1.2) scaleX(-1) rotate(20deg)`;
                } else {
                    // Bay TR -> VN. Mũi nằm bên Phải và chúi xuống 20 độ
                    planeModel.style.transform = `scale(1.2) rotate(20deg)`;
                }

                // 4. Kích hoạt camera bản đồ bay
                leafletMap.flyTo(targetCoords, 18, { animate: true, duration: 3.5 });

                // 5. Kết thúc hành trình bay
                setTimeout(() => {
                    tracker.style.opacity = '0';
                    setTimeout(() => { tracker.style.display = 'none'; }, 500);

                    mapMarker.setLatLng(targetCoords);
                    mapMarker.setOpacity(1);
                    mapMarker.bindPopup(translations[currentLang][`mapPopup_${locId}`]).openPopup();

                    if (flightRouteLine) {
                        flightRouteLine.setStyle({ opacity: 0.2, dashArray: 'none' });
                    }
                }, 3500);
            }
        }

        function openMapModal() {
            const modal = document.getElementById('map-modal');
            modal.classList.add('show');
            trackEvent('portal_modal_open', 'map', 'Factory Location Map');

            const currentCoords = mapCoordinates[currentMapLoc];

            if (!leafletMap) {
                leafletMap = L.map('map-container', { zoomControl: false }).setView([0, 0], 2);

                const DemoTiles = L.GridLayer.extend({ createTile: function (c) {
                    const s = this.getTileSize(), t = document.createElement('canvas'); t.width = s.x; t.height = s.y;
                    const g = t.getContext('2d'); g.fillStyle = '#0a3b5c'; g.fillRect(0, 0, s.x, s.y);
                    let h = (c.x * 73856093) ^ (c.y * 19349663) ^ (c.z * 83492791); const rnd = () => ((h = (h * 1664525 + 1013904223) | 0) >>> 0) / 4294967296;
                    if (c.z > 2 && rnd() > .45) { g.fillStyle = '#2f5d3a'; g.beginPath(); const cx = rnd() * s.x, cy = rnd() * s.y; g.ellipse(cx, cy, 40 + rnd() * 90, 30 + rnd() * 70, rnd() * 3, 0, 6.3); g.fill(); }
                    g.strokeStyle = 'rgba(34,211,238,.16)'; g.strokeRect(.5, .5, s.x - 1, s.y - 1); return t; } });
                new DemoTiles({ attribution: 'Demo map (no real locations)' }).addTo(leafletMap);

                const popupText = translations[currentLang][`mapPopup_${currentMapLoc}`];
                mapMarker = L.marker(currentCoords).addTo(leafletMap);
                mapMarker.bindPopup(popupText).openPopup();

                lucide.createIcons();
            } else {
                leafletMap.setView([0, 0], 2);
            }

            setTimeout(() => {
                leafletMap.invalidateSize();
                leafletMap.flyTo(currentCoords, 18, { animate: true, duration: 3.5 });
            }, 400);
        }

        function closeMapModal() {
            document.getElementById('map-modal').classList.remove('show');
            setTimeout(() => {
                if(leafletMap) leafletMap.setView([0, 0], 2);
            }, 1000);
        }

