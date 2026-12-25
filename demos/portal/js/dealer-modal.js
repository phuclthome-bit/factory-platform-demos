        // ==========================================================================
        // XỬ LÝ DEALER MODAL (TÌM ĐẠI LÝ)
        // ==========================================================================
        function openDealerModal() {
            document.getElementById('dealer-modal').classList.add('show');
            trackEvent('portal_modal_open', 'dealer', 'Find a Dealer');
            lucide.createIcons();
        }

        function closeDealerModal() {
            document.getElementById('dealer-modal').classList.remove('show');
        }
