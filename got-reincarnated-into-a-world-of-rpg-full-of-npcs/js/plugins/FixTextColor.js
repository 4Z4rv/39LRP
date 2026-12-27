//=============================================================================
// FixTextColor.js
//=============================================================================
/*:
 * @plugindesc Fix lỗi getPixel "not of type long" khi textColor nhận giá trị sai.
 */
(function() {
  var _textColor = Window_Base.prototype.textColor;
  Window_Base.prototype.textColor = function(n) {
    n = Number(n);
    if (!isFinite(n)) n = 0;
    return _textColor.call(this, Math.floor(n));
  };
})();