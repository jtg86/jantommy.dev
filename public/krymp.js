// Krymper et bilde på telefonen før det lastes opp. Det gir raskere opplasting, og fjerner sted og kamerainfo fra filen.
// Avviser med 'stort' eller 'ulesbart', som siden selv gjør om til en melding.
(function () {
    'use strict';

    const LANGSIDE = 1600;
    const MAKS_BYTES = 1400000;

    function tegn(img, kvalitet) {
        const skala = Math.min(1, LANGSIDE / Math.max(img.naturalWidth, img.naturalHeight));
        const lerret = document.createElement('canvas');
        lerret.width = Math.max(1, Math.round(img.naturalWidth * skala));
        lerret.height = Math.max(1, Math.round(img.naturalHeight * skala));
        lerret.getContext('2d').drawImage(img, 0, 0, lerret.width, lerret.height);
        return new Promise((ferdig) => lerret.toBlob(ferdig, 'image/jpeg', kvalitet));
    }

    window.krympBilde = function (fil) {
        return new Promise((ferdig, avvis) => {
            const adresse = URL.createObjectURL(fil);
            const img = new Image();
            img.onload = async () => {
                let blob = await tegn(img, 0.82);
                if (blob && blob.size > MAKS_BYTES) blob = await tegn(img, 0.6);
                URL.revokeObjectURL(adresse);
                if (blob && blob.size <= MAKS_BYTES) ferdig(blob); else avvis(new Error('stort'));
            };
            img.onerror = () => {
                URL.revokeObjectURL(adresse);
                avvis(new Error('ulesbart'));
            };
            img.src = adresse;
        });
    };
})();
